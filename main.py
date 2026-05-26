import os
import uuid
import subprocess
import json
from datetime import datetime
from fastapi import FastAPI, UploadFile, File, Form, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
import uvicorn

app = FastAPI(title="Voice & Video AI Banking Simulator")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

os.makedirs("temp_audio", exist_ok=True)
os.makedirs("temp_video", exist_ok=True)
os.makedirs("assets/faces", exist_ok=True)

SCENARIOS = {
    "angry_client": "assets/faces/angry_base.mp4",
    "happy_client": "assets/faces/happy_base.mp4"
}

def generate_xapi_statement(session_id: str, scenario: str, status: str, duration: float) -> dict:
    return {
        "actor": {
            "objectType": "Agent",
            "account": {
                "homePage": "http://bank-simulator.local",
                "name": "system_user"
            }
        },
        "verb": {
            "id": "http://adlnet.gov/expapi/verbs/completed",
            "display": {"en-US": "completed"}
        },
        "object": {
            "objectType": "Activity",
            "id": f"http://bank-simulator.local/scenarios/{scenario}",
            "definition": {
                "name": {"en-US": f"Banking Scenario: {scenario}"}
            }
        },
        "result": {
            "success": status == "success",
            "duration": f"PT{duration}S",
            "extensions": {
                "http://bank-simulator.local/extensions/session_id": session_id
            }
        },
        "timestamp": datetime.utcnow().isoformat() + "Z"
    }

@app.post("/generate-client-response/")
async def generate_client_response(
    scenario_type: str = Form(...),
    audio: UploadFile = File(...)
):
    if scenario_type not in SCENARIOS:
        raise HTTPException(status_code=400, detail="Invalid scenario type.")
    
    session_id = str(uuid.uuid4())
    audio_path = f"temp_audio/{session_id}_{audio.filename}"
    output_path = f"temp_video/{session_id}_output.mp4"
    base_video = SCENARIOS[scenario_type]
    
    try:
        with open(audio_path, "wb") as buffer:
            buffer.write(await audio.read())
            
        start_time = datetime.now()
        
        process = subprocess.run([
            "python", "inference.py",
            "--checkpoint_path", "checkpoints/wav2lip_gan.pth",
            "--face", base_video,
            "--audio", audio_path,
            "--outfile", output_path
        ], capture_output=True, text=True, timeout=120)
        
        duration = (datetime.now() - start_time).total_seconds()
        
        if process.returncode != 0:
            xapi_log = generate_xapi_statement(session_id, scenario_type, "failed", duration)
            print(json.dumps(xapi_log))
            raise HTTPException(status_code=500, detail="Video generation failed.")
            
        xapi_log = generate_xapi_statement(session_id, scenario_type, "success", duration)
        print("xAPI Statement:", json.dumps(xapi_log))
        
        return FileResponse(output_path, media_type="video/mp4")
        
    except subprocess.TimeoutExpired:
        raise HTTPException(status_code=504, detail="Wav2Lip processing timed out.")
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

if __name__ == "__main__":
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
