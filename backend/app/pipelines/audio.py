"""Audio pipeline: WebM bytes -> Groq Whisper STT -> RAG -> (ElevenLabs TTS)."""
import io
import logging
import time

import httpx
from groq import AsyncGroq

from app.config import get_settings
from app.rag.pipeline import get_rag_pipeline

logger = logging.getLogger(__name__)


async def transcribe_audio(audio_bytes: bytes) -> str:
    settings = get_settings()
    client   = AsyncGroq(api_key=settings.groq_api_key)
    audio_io = io.BytesIO(audio_bytes)
    audio_io.name = "audio.webm"
    t0 = time.perf_counter()
    resp = await client.audio.transcriptions.create(
        file=audio_io,
        model="whisper-large-v3-turbo",
        language="uz",
        response_format="text",
    )
    logger.debug("Groq STT %.2fs", time.perf_counter() - t0)
    return (resp if isinstance(resp, str) else resp.text).strip()


async def synthesize_speech(text: str) -> bytes:
    settings = get_settings()
    if not settings.elevenlabs_api_key:
        return b""   # TTS kalit yo'q — bo'sh qaytaradi

    url = f"https://api.elevenlabs.io/v1/text-to-speech/{settings.elevenlabs_voice_id}/stream"
    headers = {
        "xi-api-key": settings.elevenlabs_api_key,
        "Content-Type": "application/json",
    }
    payload = {
        "text": text,
        "model_id": "eleven_multilingual_v2",
        "voice_settings": {"stability": 0.45, "similarity_boost": 0.82, "style": 0.35},
        "output_format": "mp3_44100_128",
    }
    t0 = time.perf_counter()
    async with httpx.AsyncClient(timeout=30) as client:
        async with client.stream("POST", url, headers=headers, json=payload) as resp:
            resp.raise_for_status()
            chunks = [chunk async for chunk in resp.aiter_bytes(4096)]
    logger.debug("ElevenLabs TTS %.2fs", time.perf_counter() - t0)
    return b"".join(chunks)


async def run_audio_pipeline(audio_bytes: bytes, session_id: str = "default") -> dict:
    t_start = time.perf_counter()

    transcript = await transcribe_audio(audio_bytes)
    if not transcript:
        return {"error": "empty_transcript"}

    rag         = get_rag_pipeline()
    answer_text = await rag.query(transcript, session_id=session_id)
    tts_bytes   = await synthesize_speech(answer_text)

    latency = time.perf_counter() - t_start
    logger.info("Pipeline RTT %.2fs | %r", latency, transcript[:80])
    return {
        "transcript":   transcript,
        "answer_text":  answer_text,
        "tts_bytes":    tts_bytes,
        "latency_ms":   round(latency * 1000),
    }
