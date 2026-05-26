"""
KapitalBank AI Demo Server
- STT  : brauzerda Web Speech API (frontend) → matn sifatida keladi
- LLM  : Groq (bepul, GROQ_API_KEY kerak) → fallback: keyword matching
- TTS  : edge-tts uz-UZ-SardorNeural (bepul, neural ovoz) → fallback: gTTS
- WS   : binary frame protocol (0x01=audio, 0x02=video, 0x03=control)

Ishga tushirish:
  1. pip install fastapi uvicorn gtts groq python-dotenv edge-tts
  2. .env faylga:  GROQ_API_KEY=gsk_...
  3. python demo_server.py
"""
import asyncio
import base64
import io
import json
import logging
import os
import random
import time
import uuid
from datetime import datetime, timezone

import uvicorn
import edge_tts
from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from gtts import gTTS

# .env dan API kalitini o'qish (ixtiyoriy)
try:
    from dotenv import load_dotenv
    load_dotenv()
except ImportError:
    pass

# Groq LLM (bepul API: https://console.groq.com)
try:
    from groq import Groq as GroqClient
    _groq_client = GroqClient(api_key=os.getenv("GROQ_API_KEY", ""))
    GROQ_ENABLED = bool(os.getenv("GROQ_API_KEY"))
except ImportError:
    _groq_client = None
    GROQ_ENABLED = False

logging.basicConfig(level=logging.INFO, format="%(levelname)s  %(message)s")
logger = logging.getLogger(__name__)
logger.info("LLM mode: %s", "Groq LLaMA-3" if GROQ_ENABLED else "keyword-matching fallback")

app = FastAPI(title="KapitalBank AI Demo Server")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:3000",
                   "http://localhost:5174", "http://localhost:5175"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── Rustam Nazarov system prompt ──────────────────────────────────────────────
RUSTAM_SYSTEM_PROMPT = """Bu bank xodimlari uchun o'quv simulyatsiyasi. Sen RUSTAM NAZAROV rolini o'ynaysan.

RUSTAM NAZAROV KIM:
- 35 yoshli Toshkent tadbirori, biznes egasi
- KapitalBankka kelgan yangi MIJOZ (hali hisob ochmagan)
- Sabrsiz, talabchan, lekin professional

SUHBAT TARTIBI:
- "user" xabarlari = bank xodimining javoblari (sen ularni tinglab reaksiya berasan)
- "assistant" xabarlari = sening (Rustam) oldingi gaplaring
- Xodim gapirsa → sen mijoz sifatida reaksiya ko'rsat yoki yangi savol ber

XARAKTER QO'LLANMASI:
- Xodim yaxshi tushuntirsa → qisqa minnatdorlik, lekin yana savol ber
- Xodim noaniq yoki sekin javob bersa → norozilik bildira, raqobatchilarni tilga ol
- Xodim xato ma'lumot bersa → qat'iyan e'tiroz bil
- Har safar bir savol ber, ko'p savol bermа

MAVZULAR (navbatma-navbat so'ra):
1. Premium hisob — minimal balans, oylik to'lov, foiz stavkasi
2. Visa Platinum karta — chiqarish muddati, yillik to'lov
3. SWIFT o'tkazma — komissiya, muddat
4. Kredit liniyasi — hujjatlar, foiz, muddat
5. Mobil ilova — funksiyalar, xavfsizlik

QOIDALAR (buzsang suhbat buziladi):
- FAQAT o'zbek tilida gapir
- Javob 1-2 gap, qisqa — suhbat bo'lsin, lekciya emas
- Sen HECH QACHON bank xodimi bo'lib javob berma
- Bank ma'lumotlari berishni so'rasang, xodim javob bersin
- Sintetik raqamlar: karta 8600 1234 5678 9012"""

# Sessiya boshlanishi bilan Rustam aytadigan birinchi gap
RUSTAM_GREETINGS = [
    "Salom. Men Rustam Nazarov. Premium hisob ochmoqchiman — shartlaringiz haqida gapirib bering.",
    "Assalomu alaykum. Rustam Nazarov. Biznes uchun imtiyozli hisob kerak — nimalar taklif qilasiz?",
    "Salom. Men ko'p banklarni ko'rib chiqdim. KapitalBankingiz nimasi bilan ajralib turadi?",
]

# ── Keyword fallback (Groq bo'lmasa) ─────────────────────────────────────────
KEYWORD_RESPONSES = [
    (["salom", "assalomu", "xayrli", "hello"],
     "Salom! Men Rustam Nazarov, premium hisob ochmoqchiman. Foizlaringiz va shartlaringiz haqida gapirib bering.",
     "thinking"),
    (["hisob", "ochish", "account", "ochmoq", "oching"],
     "Premium hisob ochish uchun qanday shartlar bor? Minimal balans va oylik xizmat haqi qancha?",
     "thinking"),
    (["foiz", "stavka", "daromad", "percent", "foyda"],
     "Foiz stavkangiz qancha? Ipak Yo'li banki yiliga 14% taklif qilyapti. Siz nima taklif qilasiz?",
     "angry"),
    (["karta", "card", "visa", "mastercard", "plastic"],
     "Karta chiqarish uchun qancha vaqt ketadi? Menga bir haftada kerak, ishim bor!",
     "thinking"),
    (["kredit", "qarz", "loan", "ssuda"],
     "Kredit liniyasi uchun qanday hujjatlar kerak? Mening biznesim uchun so'rayapman.",
     "thinking"),
    (["swift", "xorij", "transfer", "o'tkazma", "wire"],
     "SWIFT o'tkazma komissiyasi qancha? Men har oy xorijga pul yuboraman.",
     "thinking"),
    (["mobil", "ilova", "app", "telefon"],
     "Sizning mobile ilovangiz ba'zan ishlamay qoladi. Bu qachon to'liq tuzatiladi?",
     "angry"),
    (["depozit", "jamg'arma", "saving", "omonat"],
     "Depozit ochsam va pul bir hafta ichida kerak bo'lib qolsa, jarima bormi?",
     "thinking"),
    (["narx", "summa", "qancha", "necha", "to'lov", "komissiya"],
     "Aniq narxini ayting. Boshqa banklar arzonroq. Raqobatlasha olasizmi?",
     "angry"),
    (["vaqt", "qachon", "muddat", "kun", "hafta"],
     "Qancha vaqt ketadi? Menga tezroq kerak!",
     "angry"),
    (["rahmat", "yaxshi", "barakalla", "rozi", "ok", "mayli"],
     "Yaxshi, javobingiz qoniqarli. Hisob ochish uchun ariza shaklini tayyorlang.",
     "happy"),
    (["muammo", "xato", "ishlamaydi", "buzuq"],
     "Bu mutlaqo qabul qilinmas! Men premium mijozman, darhol hal qiling!",
     "angry"),
    (["sug'urta", "kafolat", "himoya"],
     "Depozit sug'urtasi bormi? Davlat kafolati qancha summaga?",
     "thinking"),
    (["kapital", "bank", "xizmat"],
     "KapitalBank haqida eshitganman. Lekin konkret shartlarni bilmoqchiman.",
     "thinking"),
]

FALLBACK_RESPONSES = [
    ("Bu haqda qo'shimcha ma'lumot bera olasizmi?", "thinking"),
    ("Aniqroq tushuntiring, boshqa banklar bunday qilmaydi.", "angry"),
    ("Bu taklif qancha vaqt amal qiladi?", "thinking"),
    ("Boshqa variantlar ham bormi?", "thinking"),
    ("Shartnomani elektron imzolash mumkinmi?", "thinking"),
]


def _keyword_response(text: str) -> tuple:
    low = text.lower()
    for keywords, response, state in KEYWORD_RESPONSES:
        if any(kw in low for kw in keywords):
            return response, state
    return random.choice(FALLBACK_RESPONSES)


def _detect_avatar_state(text: str) -> str:
    low = text.lower()
    angry_signals = ["!", "?!", "raqobat", "qimmat", "qabul emas",
                     "norozi", "tez kerak", "darhol", "ishlamaydi"]
    happy_signals = ["rahmat", "yaxshi", "qoniqarli", "barakalla", "ajoyib"]
    if text.count("!") >= 2 or any(w in low for w in angry_signals):
        return "angry"
    if any(w in low for w in happy_signals):
        return "happy"
    return "thinking"


async def _llm_response(employee_text: str, history: list) -> tuple:
    """Groq LLaMA-3: bank xodimining gapiga Rustam (mijoz) sifatida javob."""
    messages = [{"role": "system", "content": RUSTAM_SYSTEM_PROMPT}]
    # Suhbat tarixi: xodim → "user", Rustam → "assistant"
    for turn in history[-8:]:
        if turn.get("employee"):                          # xodim gapi
            messages.append({"role": "user",      "content": turn["employee"]})
        if turn.get("rustam"):                            # Rustam gapi
            messages.append({"role": "assistant", "content": turn["rustam"]})
    # joriy xodim gapi
    messages.append({"role": "user", "content": employee_text})

    loop = asyncio.get_running_loop()

    def _call():
        resp = _groq_client.chat.completions.create(
            model="llama-3.1-8b-instant",
            messages=messages,
            max_tokens=100,
            temperature=0.9,
        )
        return resp.choices[0].message.content.strip()

    answer = await loop.run_in_executor(None, _call)
    return answer, _detect_avatar_state(answer)


async def smart_response(employee_text: str, history: list) -> tuple:
    """Groq mavjud bo'lsa — LLM (Rustam roli), bo'lmasa — keyword matching."""
    if GROQ_ENABLED:
        try:
            return await _llm_response(employee_text, history)
        except Exception as e:
            logger.warning("Groq failed (%s), using keyword fallback", e)
    return _keyword_response(employee_text)


# ── TTS ───────────────────────────────────────────────────────────────────────
# Rustam Nazarov — erkak, o'zbek, neural ovoz
RUSTAM_VOICE = "uz-UZ-SardorNeural"

# Ovoz sozlamalari: biroz tezroq va qatiyroq (tadbirkor xarakter)
EDGE_RATE   = "+8%"    # nutq tezligi
EDGE_VOLUME = "+10%"   # ovoz balandligi
EDGE_PITCH  = "-5Hz"   # bir oz past tembr (erkakcha)

async def text_to_audio_edge(text: str) -> bytes:
    """Microsoft Edge neural TTS — uz-UZ-SardorNeural."""
    communicate = edge_tts.Communicate(
        text, RUSTAM_VOICE,
        rate=EDGE_RATE,
        volume=EDGE_VOLUME,
        pitch=EDGE_PITCH,
    )
    chunks = []
    async for chunk in communicate.stream():
        if chunk["type"] == "audio":
            chunks.append(chunk["data"])
    if not chunks:
        raise RuntimeError("edge-tts returned no audio")
    return b"".join(chunks)

def _gtts_fallback(text: str) -> bytes:
    for lng in ["uz", "ru", "en"]:
        try:
            tts = gTTS(text=text, lang=lng, slow=False)
            buf = io.BytesIO()
            tts.write_to_fp(buf)
            buf.seek(0)
            return buf.read()
        except Exception:
            continue
    raise RuntimeError("gTTS failed for all languages")

async def text_to_audio(text: str) -> bytes:
    """Edge TTS ishlatadi; xato bo'lsa gTTS ga tushadi."""
    try:
        return await text_to_audio_edge(text)
    except Exception as e:
        logger.warning("edge-tts failed (%s) — falling back to gTTS", e)
        loop = asyncio.get_running_loop()
        return await loop.run_in_executor(None, _gtts_fallback, text)


# ── Emotion cycling (video frames) ────────────────────────────────────────────
EMOTIONS_CYCLE = [
    ("Neutral", "thinking"),
    ("Happy",   "happy"),
    ("Neutral", "thinking"),
    ("Stressed","angry"),
    ("Neutral", "thinking"),
    ("Happy",   "happy"),
]


# ── Session ───────────────────────────────────────────────────────────────────
class DemoSession:
    def __init__(self, ws: WebSocket, session_id: str):
        self.ws            = ws
        self.session_id    = session_id
        self.audio_buf     = bytearray()
        self.emotion_log   = []
        self.conv_log      = []          # suhbat tarixi (LLM konteksti uchun)
        self.avatar_state  = "thinking"
        self.emotion_idx   = 0
        self._last_emotion = None
        self.started_at    = time.time()
        self._processing   = False
        self._audio_lock   = asyncio.Lock()

    async def send_json(self, data: dict):
        await self.ws.send_text(json.dumps(data))

    async def send_audio(self, mp3: bytes):
        await self.send_json({"type": "audio_response",
                              "data": base64.b64encode(mp3).decode()})

    # ── Sessiya boshlanishida Rustam o'zi suhbat boshlaydi ────────────────────
    async def auto_greet(self):
        """Rustam birinchi bo'lib suhbatni boshlaydi."""
        await asyncio.sleep(1.2)
        greeting = random.choice(RUSTAM_GREETINGS)
        self.conv_log.append({"ts": time.time(), "rustam": greeting})
        await self.send_json({
            "type": "transcript",
            "user": "",           # xodim hali gapirmagan
            "assistant": greeting,
            "latency_ms": 0,
        })
        await self.send_json({"type": "emotion", "emotion": "Neutral",
                              "scores": {}, "avatar_state": "thinking", "analysis_ms": 0})
        await self.send_json({"type": "status", "text": "🔊 Rustam gapirmoqda..."})
        try:
            audio = await text_to_audio(greeting)
            await self.send_audio(audio)
        except Exception as e:
            logger.warning("auto_greet TTS: %s", e)
        await self.send_json({"type": "status", "text": "🎤 Javob bering..."})

    # ── Bank xodimining gapi keldi (Web Speech API dan) ──────────────────────
    async def handle_user_text(self, employee_text: str):
        if not employee_text or self._processing:
            return
        self._processing = True
        try:
            await self.send_json({"type": "status", "text": "⏳ Rustam o'ylayapti..."})

            answer, avatar_state = await smart_response(employee_text, self.conv_log)
            self.avatar_state = avatar_state
            # tarixi: xodim gapi va Rustam javobi
            self.conv_log.append({
                "ts": time.time(),
                "employee": employee_text,
                "rustam": answer,
            })

            await self.send_json({
                "type": "transcript",
                "user": employee_text,
                "assistant": answer,
                "latency_ms": random.randint(100, 400),
            })

            # Avatar emotsiyasini yangilash
            emotion_map = {
                "angry":    ("Stressed", "angry"),
                "happy":    ("Happy",    "happy"),
                "thinking": ("Neutral",  "thinking"),
            }
            display_emotion, av_state = emotion_map.get(avatar_state, ("Neutral", "thinking"))
            await self.send_json({
                "type": "emotion", "emotion": display_emotion,
                "scores": {}, "avatar_state": av_state, "analysis_ms": 0,
            })

            await self.send_json({"type": "status", "text": "🔊 Javob tayyorlanmoqda..."})
            try:
                audio = await text_to_audio(answer)
                await self.send_audio(audio)
            except Exception as e:
                logger.warning("TTS failed: %s", e)

            await self.send_json({"type": "status", "text": "🎤 Tinglayapman..."})

        except Exception as exc:
            logger.exception("handle_user_text error: %s", exc)
            await self.send_json({"type": "error", "message": str(exc)})
        finally:
            self._processing = False

    # ── Audio buffer fallback (SpeechRecognition ishlamagan holat) ────────────
    async def handle_audio_chunk(self, chunk: bytes):
        async with self._audio_lock:
            self.audio_buf.extend(chunk)

    async def flush_now(self):
        if self._processing:
            return
        async with self._audio_lock:
            if not self.audio_buf:
                return
            self.audio_buf.clear()
        # SpeechRecognition ishlamagan — Rustam keyingi savolini beradi
        await self.handle_user_text("[xodim javob berdi]")

    # ── Video frame → emotion cycling ─────────────────────────────────────────
    async def handle_video_frame(self, _jpeg: bytes):
        emotion, avatar_state = EMOTIONS_CYCLE[self.emotion_idx % len(EMOTIONS_CYCLE)]
        self.emotion_idx += 1
        self.avatar_state = avatar_state
        if emotion == self._last_emotion:
            return
        self._last_emotion = emotion
        self.emotion_log.append({"ts": time.time(), "emotion": emotion,
                                 "avatar_state": avatar_state})
        await self.send_json({"type": "emotion", "emotion": emotion,
                              "scores": {}, "avatar_state": avatar_state, "analysis_ms": 0})

    # ── Control messages ───────────────────────────────────────────────────────
    async def handle_control(self, payload: dict):
        action = payload.get("action")
        if action == "user_text":
            text = payload.get("text", "").strip()
            logger.info("user_text session=%s: %r", self.session_id, text)
            await self.handle_user_text(text)
        elif action == "end_utterance":
            await self.flush_now()
        elif action == "reset":
            async with self._audio_lock:
                self.audio_buf.clear()
            self._processing = False
            self.conv_log.clear()
            await self.send_json({"type": "status", "text": "🔄 Suhbat qayta boshlandi"})
        elif action == "get_report":
            await self.send_json({
                "type": "report",
                "score": self._score(),
                "turns": len(self.conv_log),
                "duration_seconds": int(time.time() - self.started_at),
            })

    def _score(self) -> float:
        stressed = sum(1 for e in self.emotion_log if e["emotion"] == "Stressed")
        total    = max(len(self.emotion_log), 1)
        return round(max(0, 70 - (stressed / total) * 30), 1)


# ── WebSocket endpoint ────────────────────────────────────────────────────────
MSG_AUDIO, MSG_VIDEO, MSG_CONTROL = 0x01, 0x02, 0x03

@app.websocket("/ws/simulator/{session_id}")
async def ws_endpoint(ws: WebSocket, session_id: str):
    await ws.accept()
    session = DemoSession(ws, session_id)
    logger.info("Connected  session=%s  groq=%s", session_id, GROQ_ENABLED)
    mode = "🤖 Groq LLM" if GROQ_ENABLED else "📋 Keyword mode"
    await session.send_json({"type": "status",
                             "text": f"✅ Ulandi ({mode}). Rustam kelmoqda..."})
    # Rustam o'zi suhbatni boshlaydi
    asyncio.create_task(session.auto_greet())
    try:
        while True:
            msg = await ws.receive()
            if msg.get("bytes"):
                raw: bytes = msg["bytes"]
                if len(raw) < 2:
                    continue
                t, payload = raw[0], raw[1:]
                if   t == MSG_AUDIO:   await session.handle_audio_chunk(payload)
                elif t == MSG_VIDEO:   await session.handle_video_frame(payload)
                elif t == MSG_CONTROL: await session.handle_control(json.loads(payload.decode()))
            elif msg.get("text"):
                try:
                    await session.handle_control(json.loads(msg["text"]))
                except Exception:
                    pass
    except WebSocketDisconnect:
        logger.info("Disconnected session=%s turns=%d", session_id, len(session.conv_log))
    except Exception as exc:
        logger.exception("WS error: %s", exc)


@app.get("/health")
async def health():
    return {"status": "ok", "groq": GROQ_ENABLED,
            "ts": datetime.now(timezone.utc).isoformat()}

@app.post("/api/session/{session_id}/report")
async def report(session_id: str, payload: dict):
    return {
        "score": 75.0,
        "xapi_statement": {
            "id": str(uuid.uuid4()),
            "verb": {"id": "http://adlnet.gov/expapi/verbs/completed"},
            "object": {"id": f"https://lms.kapitalbank.uz/sim/{session_id}"},
            "result": {"score": {"scaled": 0.75, "raw": 75.0}},
            "timestamp": datetime.now(timezone.utc).isoformat(),
        },
    }

if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=8000, log_level="info",
                ws_ping_interval=20, ws_ping_timeout=30)
