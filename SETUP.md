# AI Onboarding Simulator — Setup

## Backend

```powershell
cd backend
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
copy .env.example .env        # fill in OPENAI_API_KEY and ELEVENLABS_API_KEY
python run.py                 # starts on http://localhost:8000
```

## Frontend

The new **AI Full Sim** tab is already wired into `src/App.jsx`.
No extra install step — run whatever script the frontend already uses (e.g. `npm run dev`).

## WebSocket frame protocol

| Byte 0 | Payload | Direction |
|--------|---------|-----------|
| `0x01` | WebM/Opus audio chunk | client → server |
| `0x02` | JPEG frame (320×240) | client → server |
| `0x03` | JSON control (`{action}`) | client → server |

Control actions: `end_utterance`, `reset`, `get_report`

## REST

| Method | Path | Purpose |
|--------|------|---------|
| GET | `/health` | liveness check |
| POST | `/api/session/{id}/report` | generate xAPI statement |

## Synthetic data (DLP)
All mock customer data is seeded in `backend/data/bank_docs/` automatically
on first run.  No real PII ever enters the system.
