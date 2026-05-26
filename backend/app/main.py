"""
FastAPI WebSocket Orchestrator — KapitalBank AI Onboarding Simulator
Handles parallel binary audio + video streams from a single WS connection.

Frame protocol (binary messages):
  [1 byte type][payload bytes]
  type 0x01 = audio chunk (WebM/opus)
  type 0x02 = video frame  (JPEG)
  type 0x03 = control JSON (UTF-8)
"""
import asyncio
import base64
import json
import logging
import time
import uuid
from datetime import datetime, timezone
from typing import Optional

from fastapi import FastAPI, WebSocket, WebSocketDisconnect, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from app.config import get_settings
from app.pipelines.audio import run_audio_pipeline
from app.pipelines.video import analyze_frame
from app.rag.pipeline import get_rag_pipeline
from app.services.xapi import build_xapi_statement, compute_score

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

settings = get_settings()

app = FastAPI(title="KapitalBank AI Simulator", version="1.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins.split(","),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

MSG_AUDIO = 0x01
MSG_VIDEO = 0x02
MSG_CONTROL = 0x03

AUDIO_BUFFER_FLUSH_BYTES = 32_000   # ~2s of opus at 16kbps
VIDEO_ANALYSIS_INTERVAL = 60.0      # video analiz frontend'ga ko'chirildi (face-api.js)


# ── Startup ──────────────────────────────────────────────────────────────────

@app.on_event("startup")
async def _startup():
    rag = get_rag_pipeline()
    await rag.initialize()
    logger.info("RAG pipeline initialised")


# ── REST helpers ──────────────────────────────────────────────────────────────

@app.get("/health")
async def health():
    return {"status": "ok", "ts": datetime.now(timezone.utc).isoformat()}


ADVISOR_SYSTEM = """Sen bank o'quv trenerisan. Bank xodimi (stajyor) hozir AI mijoz bilan jonli suhbat olib bormoqda.

Mijoz so'nggi xabar yuborganda xodimga 2 yoki 3 ta tayyor javob varianti taklif qil.

FORMAT (har doim aynan shunday):
1. [birinchi variant — qisqa, to'g'ridan-to'g'ri]
2. [ikkinchi variant — biroz batafsil]
3. [uchinchi variant — muqobil yondashuv, ixtiyoriy]

Qoidalar:
- Faqat O'zbek tilida
- Har variant 1-2 gap, xodim og'zidan aytadigan so'z
- Tirnoq yoki izoh qo'shma, faqat variant matni
- Agar xodim savol bersa — variantlar emas, qisqa maslahat ber"""


@app.post("/api/advisor")
async def advisor_chat(payload: dict):
    """Return response options based on latest customer message."""
    from groq import AsyncGroq
    client = AsyncGroq(api_key=settings.groq_api_key)

    conversation = payload.get("conversation", [])
    question     = payload.get("question", "")
    bank_context = payload.get("bank_context", "")

    conv_text = "\n".join(
        f"{'Mijoz' if m['role'] == 'assistant' else 'Xodim'}: {m['text']}"
        for m in conversation[-8:]
    )

    if question:
        user_msg = (
            f"Bank: {bank_context}\n\nSuhbat:\n{conv_text}\n\n"
            f"Xodim savoli: {question}\n\nQisqa maslahat ber."
        )
    else:
        last = conversation[-1] if conversation else {}
        last_text = last.get("text", "")
        user_msg = (
            f"Bank: {bank_context}\n\nSuhbat:\n{conv_text}\n\n"
            f"Mijoz eng so'nggi gapirdi: \"{last_text}\"\n\n"
            f"Xodim nima deyishi kerak? 2-3 variant ko'rsat."
        )

    resp = await client.chat.completions.create(
        model="llama-3.1-8b-instant",
        messages=[
            {"role": "system", "content": ADVISOR_SYSTEM},
            {"role": "user",   "content": user_msg},
        ],
        max_tokens=180,
        temperature=0.4,
    )
    return {"advice": resp.choices[0].message.content.strip()}


SCORE_SYSTEM = """Sen bank o'quv baho beruvchisan. Bank xodimi (stajyor) va AI mijoz o'rtasidagi suhbatni baholamoqchisan.

Quyidagi 4 ta mezon bo'yicha 0-100 ball ber:
- empathy: Mijozga nisbatan samimiylik, sabr, yordamchilik
- accuracy: Berilgan ma'lumotlarning to'g'riligi (foiz, muddat, hujjatlar)
- speed: Javoblarning aniqlik va qisqalik darajasi (ortiqcha gap yo'q)
- professionalism: Bank terminologiyasi to'g'ri ishlatilishi, odobli muloqot

FAQAT JSON qaytargil, hech qanday izoh yo'q:
{"empathy": 75, "accuracy": 80, "speed": 70, "professionalism": 85, "overall": 78, "feedback": "Qisqa izoh"}"""


@app.post("/api/score")
async def score_conversation(payload: dict):
    """Score a conversation using Groq LLM."""
    from groq import AsyncGroq
    client = AsyncGroq(api_key=settings.groq_api_key)

    conversation = payload.get("conversation", [])
    bank_context = payload.get("bank_context", "")

    if not conversation:
        return {"empathy": 0, "accuracy": 0, "speed": 0, "professionalism": 0, "overall": 0, "feedback": ""}

    conv_text = "\n".join(
        f"{'Mijoz' if m['role'] == 'assistant' else 'Xodim'}: {m['text']}"
        for m in conversation[-20:]
    )

    user_msg = f"Bank: {bank_context}\n\nSuhbat:\n{conv_text}\n\nBaholang."

    try:
        resp = await client.chat.completions.create(
            model="llama-3.1-8b-instant",
            messages=[
                {"role": "system", "content": SCORE_SYSTEM},
                {"role": "user",   "content": user_msg},
            ],
            max_tokens=120,
            temperature=0.2,
        )
        import json as _json
        text = resp.choices[0].message.content.strip()
        # Extract JSON from response
        start = text.find("{")
        end   = text.rfind("}") + 1
        if start >= 0 and end > start:
            return _json.loads(text[start:end])
    except Exception as exc:
        logger.warning("Score error: %s", exc)

    return {"empathy": 60, "accuracy": 60, "speed": 60, "professionalism": 60, "overall": 60, "feedback": ""}


@app.post("/api/session/{session_id}/report")
async def generate_report(session_id: str, payload: dict):
    """Build and return the xAPI statement for a completed session."""
    score = compute_score(
        payload.get("conversation_log", []),
        payload.get("emotion_log", []),
    )
    statement = build_xapi_statement(
        employee_id=payload.get("employee_id", "EMP-0000"),
        employee_name=payload.get("employee_name", "Unknown"),
        session_id=session_id,
        score_percent=score,
        emotion_log=payload.get("emotion_log", []),
        conversation_log=payload.get("conversation_log", []),
        duration_seconds=payload.get("duration_seconds", 0),
    )
    return {"score": score, "xapi_statement": statement}


# ── WebSocket session state ───────────────────────────────────────────────────

class SimulatorSession:
    def __init__(self, ws: WebSocket, session_id: str):
        self.ws = ws
        self.session_id = session_id
        self.audio_buffer = bytearray()
        self.emotion_log: list[dict] = []
        self.conversation_log: list[dict] = []
        self.avatar_state = "thinking"
        self.last_video_ts = 0.0
        self.started_at = time.time()
        self._audio_lock = asyncio.Lock()
        self._processing_audio = False

    async def send_json(self, data: dict):
        await self.ws.send_text(json.dumps(data))

    async def send_audio(self, audio_bytes: bytes):
        """Send audio response as base64-encoded JSON envelope."""
        await self.send_json({
            "type": "audio_response",
            "data": base64.b64encode(audio_bytes).decode(),
        })

    async def handle_audio_chunk(self, chunk: bytes):
        async with self._audio_lock:
            self.audio_buffer.extend(chunk)
            should_flush = len(self.audio_buffer) >= AUDIO_BUFFER_FLUSH_BYTES
        if should_flush and not self._processing_audio:
            asyncio.create_task(self._flush_audio())

    async def flush_audio_now(self):
        """Called when client sends end-of-utterance control message."""
        if len(self.audio_buffer) > 512 and not self._processing_audio:
            asyncio.create_task(self._flush_audio())

    async def _flush_audio(self):
        self._processing_audio = True
        try:
            async with self._audio_lock:
                if not self.audio_buffer:
                    return
                audio_bytes = bytes(self.audio_buffer)
                self.audio_buffer.clear()

            await self.send_json({"type": "status", "text": "⏳ Tahlil qilinmoqda..."})

            result = await run_audio_pipeline(audio_bytes, session_id=self.session_id)

            if "error" in result:
                await self.send_json({"type": "error", "message": result["error"]})
                return

            self.conversation_log.append({
                "ts": time.time(),
                "user": result["transcript"],
                "assistant": result["answer_text"],
                "latency_ms": result["latency_ms"],
            })

            await self.send_json({
                "type": "transcript",
                "user": result["transcript"],
                "assistant": result["answer_text"],
                "latency_ms": result["latency_ms"],
            })
            await self.send_audio(result["tts_bytes"])
            await self.send_json({"type": "status", "text": "🎤 Tinglayapman..."})
        except Exception as exc:
            logger.exception("Audio pipeline error: %s", exc)
            await self.send_json({"type": "error", "message": str(exc)})
        finally:
            self._processing_audio = False

    async def handle_video_frame(self, jpeg_bytes: bytes):
        now = time.time()
        if now - self.last_video_ts < VIDEO_ANALYSIS_INTERVAL:
            return
        self.last_video_ts = now
        loop = asyncio.get_event_loop()
        result = await loop.run_in_executor(None, analyze_frame, jpeg_bytes)
        self.emotion_log.append({
            "ts": now,
            "emotion": result["emotion"],
            "avatar_state": result["avatar_state"],
        })
        self.avatar_state = result["avatar_state"]
        await self.send_json({
            "type": "emotion",
            "emotion": result["emotion"],
            "scores": result["scores"],
            "avatar_state": result["avatar_state"],
            "analysis_ms": result["analysis_ms"],
        })

    async def _send_greeting(self):
        """Mijoz salomlashuvini frontendga yuboradi — suhbatni AI boshlaydi."""
        rag = get_rag_pipeline()
        greeting = rag.get_greeting(self.session_id)
        if not greeting:
            return
        # TTS
        from app.pipelines.audio import synthesize_speech
        tts_bytes = await synthesize_speech(greeting)
        # Frontendga transcript sifatida yuboramiz (role=assistant = mijoz)
        await self.send_json({
            "type":       "transcript",
            "user":       "",            # xodim hali gapirmagan
            "assistant":  greeting,
            "latency_ms": 0,
        })
        await self.send_audio(tts_bytes)
        await self.send_json({"type": "status", "text": "🎤 Gapira boshlang..."})
        logger.info("Session %s greeting sent", self.session_id)

    async def handle_control(self, payload: dict):
        action = payload.get("action")
        if action == "set_bank":
            bank_ctx = payload.get("bankContext", "")
            if bank_ctx:
                rag = get_rag_pipeline()
                rag.set_session_meta(self.session_id, bank_context=bank_ctx)
                logger.info("Session %s bank set: %s", self.session_id, payload.get("bankId"))
        elif action == "set_character":
            char_id = payload.get("characterId", "")
            if char_id:
                rag = get_rag_pipeline()
                rag.set_session_meta(self.session_id, character_id=char_id)
                logger.info("Session %s character set: %s", self.session_id, char_id)
            # Ikki control ham kelgach greetingni yuborish uchun kichik kechikish
            asyncio.create_task(self._send_greeting())
        elif action == "end_utterance":
            await self.flush_audio_now()
        elif action == "reset":
            async with self._audio_lock:
                self.audio_buffer.clear()
            self._processing_audio = False
            await self.send_json({"type": "status", "text": "🔄 Qayta boshlandi"})
        elif action == "get_report":
            score = compute_score(self.conversation_log, self.emotion_log)
            await self.send_json({
                "type": "report",
                "score": score,
                "turns": len(self.conversation_log),
                "duration_seconds": int(time.time() - self.started_at),
                "emotion_summary": _emotion_summary(self.emotion_log),
            })


def _emotion_summary(log: list[dict]) -> dict:
    if not log:
        return {}
    counts: dict[str, int] = {}
    for e in log:
        counts[e["emotion"]] = counts.get(e["emotion"], 0) + 1
    total = len(log)
    return {k: round(v / total * 100, 1) for k, v in counts.items()}


# ── WebSocket endpoint ────────────────────────────────────────────────────────

@app.websocket("/ws/simulator/{session_id}")
async def simulator_ws(ws: WebSocket, session_id: str):
    await ws.accept()
    session = SimulatorSession(ws, session_id)
    logger.info("WS connected session=%s", session_id)
    await session.send_json({"type": "status", "text": "✅ Ulandi. Gapira boshlang!"})

    try:
        while True:
            msg = await ws.receive()
            if "bytes" in msg and msg["bytes"]:
                raw: bytes = msg["bytes"]
                if len(raw) < 2:
                    continue
                msg_type = raw[0]
                payload = raw[1:]
                if msg_type == MSG_AUDIO:
                    await session.handle_audio_chunk(payload)
                elif msg_type == MSG_VIDEO:
                    await session.handle_video_frame(payload)
                elif msg_type == MSG_CONTROL:
                    ctrl = json.loads(payload.decode())
                    await session.handle_control(ctrl)
            elif "text" in msg and msg["text"]:
                try:
                    ctrl = json.loads(msg["text"])
                    await session.handle_control(ctrl)
                except json.JSONDecodeError:
                    pass
    except WebSocketDisconnect:
        logger.info("WS disconnected session=%s turns=%d", session_id, len(session.conversation_log))
    except Exception as exc:
        logger.exception("WS error session=%s: %s", session_id, exc)
        try:
            await session.send_json({"type": "error", "message": str(exc)})
        except Exception:
            pass
