import base64
import json
import time
import asyncio
import logging
import numpy as np
import cv2
from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from typing import List, Dict, Any

# Configure structured logging
logging.basicConfig(level=logging.INFO, format="[%(levelname)s] %(message)s")
logger = logging.getLogger(__name__)

app = FastAPI(title="Video Emotion Analytics API")

REPORT_INTERVAL_SECONDS = 5.0

# ==========================================
# Score Calculation (Fixed & Normalized)
# ==========================================
def calculate_politeness_score(emotions: List[Dict[str, float]]) -> Dict[str, Any]:
    """
    Analyzes aggregated emotions over a 5-second window.
    Returns a normalized Politeness & Confidence Score (0-100).
    
    Fixes applied:
    - Score is now normalized by total frame count (not absolute).
    - Dominant emotion logic is corrected with proper priority order.
    """
    if not emotions:
        return {"score": 0, "dominant": "unknown", "summary": {}}

    total = len(emotions)

    happy_frames   = sum(1 for e in emotions if e.get('happy', 0) > 30.0)
    neutral_frames = sum(1 for e in emotions if e.get('neutral', 0) > 40.0)
    angry_frames   = sum(1 for e in emotions if e.get('angry', 0) > 20.0)
    sad_frames     = sum(1 for e in emotions if e.get('sad', 0) > 20.0)

    # FIX #5: Normalize ratios (0.0 - 1.0) so score is session-length-independent
    happy_ratio   = happy_frames / total
    neutral_ratio = neutral_frames / total
    angry_ratio   = angry_frames / total
    sad_ratio     = sad_frames / total

    # Weighted scoring: positive signals add, negative signals deduct
    score = 50 + (happy_ratio * 35) + (neutral_ratio * 10) \
               - (angry_ratio * 40) - (sad_ratio * 25)

    score = max(0, min(100, int(score)))

    summary = {
        "happy_frames":   happy_frames,
        "neutral_frames": neutral_frames,
        "angry_frames":   angry_frames,
        "sad_frames":     sad_frames,
        "total_analyzed": total
    }

    # FIX #6: Fixed dominant emotion priority (angry > sad > happy > neutral)
    if angry_ratio > 0.15:
        dominant = "angry"
    elif sad_ratio > 0.20:
        dominant = "sad/stressed"
    elif happy_ratio > neutral_ratio:
        dominant = "happy"
    else:
        dominant = "neutral"

    return {"score": score, "dominant": dominant, "summary": summary}


# ==========================================
# WebSocket Endpoint (All fixes applied)
# ==========================================
@app.websocket("/ws/face-analytics")
async def face_analytics_endpoint(websocket: WebSocket):
    """
    WebSocket handler that receives live base64 video frames,
    analyzes facial expressions, and pushes JSON metrics every 5 seconds.
    """
    await websocket.accept()
    logger.info("Client connected to Video Emotion Analytics WebSocket.")

    # FIX #1: Per-connection local buffer (no more global state / race condition)
    local_emotion_history: List[Dict[str, float]] = []

    # FIX #2: Use asyncio.get_running_loop() (Python 3.10+ compatible)
    last_report_time = asyncio.get_running_loop().time()

    try:
        while True:
            data = await websocket.receive_text()

            try:
                payload = json.loads(data)
            except json.JSONDecodeError:
                logger.warning("Received malformed JSON, skipping frame.")
                continue

            if payload.get("event") == "video_frame":
                img_data = payload.get("image_b64")

                # FIX #3: Guard against None before string operations
                if not img_data or not isinstance(img_data, str):
                    logger.warning("Received empty or invalid image_b64 field.")
                    continue

                # Strip data URI prefix (e.g., "data:image/jpeg;base64,...")
                if "," in img_data:
                    img_data = img_data.split(",", 1)[1]

                try:
                    img_bytes = base64.b64decode(img_data)
                    np_arr = np.frombuffer(img_bytes, np.uint8)
                    frame = cv2.imdecode(np_arr, cv2.IMREAD_COLOR)
                except Exception as decode_err:
                    logger.warning(f"Frame decode failed: {decode_err}")
                    continue

                if frame is not None:
                    try:
                        # DeepFace runs synchronously — wrap in thread executor
                        # to avoid blocking the async event loop
                        loop = asyncio.get_running_loop()
                        analysis = await loop.run_in_executor(
                            None,
                            lambda: __import__('deepface').DeepFace.analyze(
                                img_path=frame,
                                actions=['emotion'],
                                enforce_detection=False,
                                silent=True
                            )
                        )

                        if isinstance(analysis, list):
                            analysis = analysis[0]

                        # FIX #1: Append to per-connection local buffer
                        local_emotion_history.append(analysis['emotion'])

                    except Exception as deepface_err:
                        # Log but don't crash on a single bad frame
                        logger.debug(f"DeepFace analysis skipped: {deepface_err}")

                # Check if 5-second reporting window has elapsed
                current_time = asyncio.get_running_loop().time()  # FIX #2
                if current_time - last_report_time >= REPORT_INTERVAL_SECONDS:
                    result = calculate_politeness_score(local_emotion_history)

                    report_payload = {
                        "event":            "emotion_report",
                        "timestamp":        round(current_time, 2),
                        "politeness_score": result["score"],
                        "dominant_emotion": result["dominant"],
                        "details":          result["summary"]
                    }

                    await websocket.send_json(report_payload)
                    logger.info(f"5s Report sent: score={result['score']}, dominant={result['dominant']}")

                    # Reset for next window
                    local_emotion_history.clear()
                    last_report_time = current_time

    except WebSocketDisconnect:
        # FIX #4: Do NOT call websocket.close() after disconnect — connection is already gone
        logger.info("Client disconnected cleanly from Video Analytics.")
    except Exception as e:
        logger.error(f"Unexpected WebSocket error: {e}")
        # Only attempt close if connection is still open
        try:
            await websocket.close(code=1011)
        except Exception:
            pass  # Already closed, ignore


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("face_analytics:app", host="0.0.0.0", port=8001, reload=True)
