import asyncio
import os
import base64
import json
import uuid
import subprocess
import shutil
from fastapi import FastAPI, WebSocket, WebSocketDisconnect, UploadFile, File, Form
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from typing import AsyncGenerator

# External libraries for STT, LLM, and TTS
# pip install fastapi uvicorn openai langchain
from openai import AsyncOpenAI

app = FastAPI(title="Voice Conversation Simulator API")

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

app.mount("/temp_video", StaticFiles(directory="temp_video"), name="temp_video")

SCENARIOS = {
    "rustam": "assets/faces/happy_base.mp4",
    "dilnoza": "assets/faces/happy_base.mp4",
    "jasur": "assets/faces/happy_base.mp4",
    "hamid": "assets/faces/happy_base.mp4",
    "angry_client": "assets/faces/angry_base.mp4",
    "happy_client": "assets/faces/happy_base.mp4"
}

# Ensure API keys are set in the environment
client = AsyncOpenAI(api_key=os.environ.get("OPENAI_API_KEY", "mock-api-key"))

# ==========================================
# 1. Speech-to-Text (STT) Wrapper
# ==========================================
async def transcribe_audio_chunk(audio_bytes: bytes) -> str:
    """
    Transcribes incoming raw audio bytes using a fast STT model.
    For sub-second latency, use Deepgram or an optimized local Whisper model.
    """
    # Mock implementation of transcription for structural demonstration
    # In production: 
    # file_obj = io.BytesIO(audio_bytes)
    # file_obj.name = "chunk.wav"
    # transcript = await client.audio.transcriptions.create(model="whisper-1", file=file_obj)
    # return transcript.text
    
    await asyncio.sleep(0.3) # Simulate network/processing delay
    return "Men kredit rasmiylashtirmoqchi edim, qanday hujjatlar kerak?"

# ==========================================
# 2. LangChain RAG Pipeline Integration
# ==========================================
async def process_text_via_rag(text: str) -> str:
    """
    Passes the transcribed text into the internal RAG pipeline.
    This generates a policy-compliant response based on bank manuals.
    """
    # Mocking LangChain chain.ainvoke for asynchronous execution
    # response = await rag_chain.ainvoke({"question": text})
    # return response
    
    await asyncio.sleep(0.5) # Simulate LLM inference delay
    return "Assalomu alaykum! Kredit rasmiylashtirish uchun pasport va daromadlar to'g'risida ma'lumotnoma talab qilinadi."

# ==========================================
# 3. Text-to-Speech (TTS) Wrapper
# ==========================================
async def synthesize_speech_stream(text: str) -> AsyncGenerator[bytes, None]:
    """
    Converts text back to speech. For <2s latency, we stream the audio chunks 
    back to the client via WebSockets as soon as they are generated.
    """
    try:
        response = await client.audio.speech.create(
            model="tts-1",
            voice="alloy",
            input=text,
            response_format="mp3"
        )
        
        # Yield audio chunks directly as they are downloaded
        async for chunk in response.iter_bytes(chunk_size=4096):
            if chunk:
                yield chunk
    except Exception as e:
        # Mocking the generator fallback if no API key is provided during testing
        print(f"[TTS Warning] Skipping real TTS stream due to API error: {e}")
        yield b'mock_audio_data_stream_chunk_1'
        yield b'mock_audio_data_stream_chunk_2'

# ==========================================
# 3.5 Full Pipeline for Turn-Based Video Generation
# ==========================================
@app.post("/api/chat-video")
async def chat_video(audio: UploadFile = File(...), character_id: str = Form(...)):
    session_id = str(uuid.uuid4())
    audio_path = f"temp_audio/{session_id}_{audio.filename}"
    output_path = f"temp_video/{session_id}_output.mp4"
    tts_audio_path = f"temp_audio/{session_id}_tts.wav"
    
    # 1. Save user audio
    with open(audio_path, "wb") as buffer:
        shutil.copyfileobj(audio.file, buffer)
        
    with open(audio_path, "rb") as f:
        audio_bytes = f.read()
        
    # 2. STT
    user_text = await transcribe_audio_chunk(audio_bytes)
    
    # 3. RAG/LLM
    ai_text = await process_text_via_rag(user_text)
    
    # 4. TTS (mocking the save to file)
    with open(tts_audio_path, "wb") as f:
        async for chunk in synthesize_speech_stream(ai_text):
            f.write(chunk)
            
    # 5. Wav2Lip Inference
    base_video = SCENARIOS.get(character_id, "assets/faces/happy_base.mp4")
    
    # Check if base video exists, otherwise just touch it so we can fallback properly
    if not os.path.exists(base_video):
        with open(base_video, "w") as f: f.write("mock")
        
    try:
        # We try to run the actual wav2lip inference if it exists in the workspace
        if os.path.exists("inference.py"):
            process = subprocess.run([
                "python", "inference.py",
                "--checkpoint_path", "checkpoints/wav2lip_gan.pth",
                "--face", base_video,
                "--audio", tts_audio_path,
                "--outfile", output_path
            ], capture_output=True, text=True, timeout=120)
            if process.returncode != 0:
                print(f"[Wav2Lip Error] {process.stderr}")
                raise Exception("Wav2Lip process failed")
        else:
            print("[Wav2Lip Mock] inference.py not found. Returning base video as output.")
            shutil.copy(base_video, output_path)
    except Exception as e:
        print(f"[Wav2Lip Exception] {e}. Falling back to base video.")
        shutil.copy(base_video, output_path)

    # Note: We must return the transcript texts via headers because we are returning a FileResponse
    # or we can return JSON with a URL if we served static files.
    # Let's serve static files for temp_video to return JSON.
    return {
        "video_url": f"http://localhost:8000/temp_video/{session_id}_output.mp4",
        "transcript": {
            "user": user_text,
            "assistant": ai_text
        }
    }

# ==========================================
# 4. Real-Time WebSocket Endpoint
# ==========================================
@app.websocket("/ws/voice-simulator")
async def voice_simulator_endpoint(websocket: WebSocket):
    """
    WebSocket handler for bi-directional, low-latency audio streaming.
    Receives base64-encoded audio chunks, processes them, and streams back binary audio.
    """
    await websocket.accept()
    print("[INFO] Intern connected to Voice Simulator WebSocket.")

    try:
        while True:
            # 1. Receive incoming message from the frontend simulator
            data = await websocket.receive_text()
            payload = json.loads(data)
            
            if payload.get("event") == "audio_in":
                audio_b64 = payload.get("audio_data")
                audio_bytes = base64.b64decode(audio_b64)
                
                # 2. STT: Transcribe
                transcribed_text = await transcribe_audio_chunk(audio_bytes)
                print(f"[STT] Intern said: {transcribed_text}")
                
                # Send text transcript to frontend for UI chat logs
                await websocket.send_json({
                    "event": "transcript", 
                    "text": transcribed_text, 
                    "speaker": "intern"
                })

                # 3. RAG: Generate AI Customer Response
                ai_response_text = await process_text_via_rag(transcribed_text)
                print(f"[RAG] AI Customer answered: {ai_response_text}")
                
                # Send AI text transcript to frontend
                await websocket.send_json({
                    "event": "transcript", 
                    "text": ai_response_text, 
                    "speaker": "ai_customer"
                })

                # 4. TTS: Stream Audio Response back to Intern
                await websocket.send_json({"event": "audio_stream_start"})
                
                async for audio_chunk in synthesize_speech_stream(ai_response_text):
                    # Send raw binary bytes back over the WebSocket for immediate playback
                    await websocket.send_bytes(audio_chunk)
                    
                await websocket.send_json({"event": "audio_stream_end"})

    except WebSocketDisconnect:
        print("[INFO] Intern disconnected from Voice Simulator.")
    except Exception as e:
        print(f"[ERROR] Unexpected WebSocket error: {e}")
        await websocket.close(code=1011)

if __name__ == "__main__":
    import uvicorn
    # Run the server with: python voice_simulator.py
    uvicorn.run("voice_simulator:app", host="0.0.0.0", port=8000, reload=True)
