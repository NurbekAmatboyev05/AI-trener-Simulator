"""Video pipeline: JPEG frame bytes -> DeepFace emotion detection."""
import io
import logging
import time
from typing import Optional

import cv2
import numpy as np

logger = logging.getLogger(__name__)

# Map DeepFace dominant emotion -> our 3-class schema
_EMOTION_MAP = {
    "happy": "Happy",
    "surprise": "Happy",
    "neutral": "Neutral",
    "sad": "Stressed",
    "angry": "Stressed",
    "fear": "Stressed",
    "disgust": "Stressed",
}

# AI Avatar states driven by emotion + conversation tension
_AVATAR_STATE_MAP = {
    "Happy": "happy",
    "Neutral": "thinking",
    "Stressed": "angry",
}


def analyze_frame(jpeg_bytes: bytes) -> dict:
    """Run DeepFace on a single JPEG frame. Returns emotion + avatar state."""
    try:
        # Import lazily so the app starts fast even if GPU is cold
        from deepface import DeepFace

        arr = np.frombuffer(jpeg_bytes, dtype=np.uint8)
        frame = cv2.imdecode(arr, cv2.IMREAD_COLOR)
        if frame is None:
            return _default_result("bad_frame")

        t0 = time.perf_counter()
        results = DeepFace.analyze(
            img_path=frame,
            actions=["emotion"],
            enforce_detection=False,
            silent=True,
        )
        elapsed = time.perf_counter() - t0

        if not results:
            return _default_result("no_face")

        dominant = results[0]["dominant_emotion"]
        scores = results[0]["emotion"]
        mapped = _EMOTION_MAP.get(dominant, "Neutral")
        avatar_state = _AVATAR_STATE_MAP[mapped]

        logger.debug("DeepFace %.2fs dominant=%s mapped=%s", elapsed, dominant, mapped)
        return {
            "emotion": mapped,
            "raw_emotion": dominant,
            "scores": {k: round(v, 1) for k, v in scores.items()},
            "avatar_state": avatar_state,
            "analysis_ms": round(elapsed * 1000),
        }
    except Exception as exc:
        logger.warning("DeepFace error: %s", exc)
        return _default_result("error")


def _default_result(reason: str) -> dict:
    return {
        "emotion": "Neutral",
        "raw_emotion": "neutral",
        "scores": {},
        "avatar_state": "thinking",
        "analysis_ms": 0,
        "note": reason,
    }
