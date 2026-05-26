"""xAPI (Tin Can) payload builder for iSpring LMS integration."""
import uuid
from datetime import datetime, timezone
from typing import List


def build_xapi_statement(
    employee_id: str,
    employee_name: str,
    session_id: str,
    score_percent: float,
    emotion_log: List[dict],
    conversation_log: List[dict],
    duration_seconds: int,
) -> dict:
    """Return a single xAPI statement envelope ready for LRS/iSpring ingest."""
    return {
        "id": str(uuid.uuid4()),
        "actor": {
            "objectType": "Agent",
            "name": employee_name,
            "account": {
                "homePage": "https://hr.kapitalbank.uz",
                "name": employee_id,
            },
        },
        "verb": {
            "id": "http://adlnet.gov/expapi/verbs/completed",
            "display": {"en-US": "completed", "uz-UZ": "yakunladi"},
        },
        "object": {
            "objectType": "Activity",
            "id": f"https://lms.kapitalbank.uz/activities/onboarding-sim/{session_id}",
            "definition": {
                "name": {
                    "en-US": "AI Voice Onboarding Simulator",
                    "uz-UZ": "Ovozli Onboarding Simulyatori",
                },
                "type": "http://adlnet.gov/expapi/activities/simulation",
            },
        },
        "result": {
            "score": {
                "scaled": round(score_percent / 100, 4),
                "raw": score_percent,
                "min": 0,
                "max": 100,
            },
            "completion": True,
            "success": score_percent >= 70,
            "duration": _iso_duration(duration_seconds),
            "extensions": {
                "https://lms.kapitalbank.uz/xapi/ext/emotion_log": emotion_log[-20:],
                "https://lms.kapitalbank.uz/xapi/ext/conversation_turns": len(conversation_log),
            },
        },
        "context": {
            "platform": "KapitalBank AI Simulator v1.0",
            "language": "uz-UZ",
            "extensions": {
                "https://lms.kapitalbank.uz/xapi/ext/session_id": session_id,
            },
        },
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "stored": datetime.now(timezone.utc).isoformat(),
        "authority": {
            "objectType": "Agent",
            "name": "KapitalBank LRS",
            "mbox": "mailto:lrs@kapitalbank.uz",
        },
        "version": "1.0.3",
    }


def compute_score(conversation_log: List[dict], emotion_log: List[dict]) -> float:
    """Heuristic scoring: penalise stressed emotions, reward correct answers."""
    if not conversation_log:
        return 0.0
    total = len(conversation_log)
    stressed = sum(1 for e in emotion_log if e.get("emotion") == "Stressed")
    happy = sum(1 for e in emotion_log if e.get("emotion") == "Happy")
    emotion_total = max(len(emotion_log), 1)

    stress_penalty = (stressed / emotion_total) * 30
    happy_bonus = (happy / emotion_total) * 10
    base = 60 + happy_bonus - stress_penalty
    return max(0.0, min(100.0, round(base, 1)))


def _iso_duration(seconds: int) -> str:
    h = seconds // 3600
    m = (seconds % 3600) // 60
    s = seconds % 60
    return f"PT{h}H{m}M{s}S" if h else f"PT{m}M{s}S"
