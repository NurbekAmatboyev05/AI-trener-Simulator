import React, { useCallback, useEffect, useRef, useState } from "react";
import { useWebcam }         from "../hooks/useWebcam";
import { useFaceEmotion }    from "../hooks/useFaceEmotion";
import { EMOTION_COLORS, EMOTION_ICONS, AVATAR_STATE_LABELS } from "../utils/emotionUtils";
import { ConnectionBadge }   from "./ConnectionBadge";
import { MicButton }         from "./MicButton";
import CoachChat             from "./CoachChat";

export default function Simulator({ bank, character, onTranscriptChange, onEmotionLog }) {
  const SESSION_ID = useRef(`${bank?.id ?? "kapital"}-sess-${Date.now()}`).current;
  const [isConnected, setIsConnected] = useState(true);
  const [isSpeaking,  setIsSpeaking]  = useState(false);
  const [status,      setStatus]      = useState("Tayyor");
  const [transcript,  setTranscript]  = useState([]);
  const [videoUrl,    setVideoUrl]    = useState(null);
  
  const chatBottomRef   = useRef(null);
  const emotionLogRef   = useRef([]);
  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);

  useEffect(() => {
    chatBottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [transcript]);

  useEffect(() => {
    onTranscriptChange?.(transcript);
  }, [transcript, onTranscriptChange]);

  const [isRecording, setIsRecording] = useState(false);
  
  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaRecorderRef.current = new MediaRecorder(stream);
      audioChunksRef.current = [];
      
      mediaRecorderRef.current.ondataavailable = (e) => {
        if (e.data.size > 0) audioChunksRef.current.push(e.data);
      };
      
      mediaRecorderRef.current.onstop = async () => {
        setStatus("⏳ Tahlil qilinmoqda... Wav2Lip videoga ishlov bermoqda");
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        const formData = new FormData();
        formData.append('audio', audioBlob, 'record.webm');
        formData.append('character_id', character?.id || 'rustam');

        try {
          const res = await fetch("http://localhost:8000/api/chat-video", {
            method: "POST",
            body: formData
          });
          const data = await res.json();
          
          if (data.transcript) {
            setTranscript((prev) => [
              ...prev,
              { role: "user", text: data.transcript.user },
              { role: "assistant", text: data.transcript.assistant }
            ]);
          }
          if (data.video_url) {
            // Append timestamp to bust cache so new video loads
            setVideoUrl(`${data.video_url}?t=${Date.now()}`);
            setIsSpeaking(true);
            setStatus("🔊 Javob o'qilmoqda...");
          } else {
             setStatus("Tayyor");
          }
        } catch(err) {
          console.error(err);
          setStatus("❌ Xatolik yuz berdi");
        }
      };
      
      mediaRecorderRef.current.start();
      setIsRecording(true);
      setStatus("🎤 Tinglayapman...");
    } catch(err) {
      console.error(err);
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === "recording") {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      mediaRecorderRef.current.stream.getTracks().forEach(t => t.stop());
    }
  };

  const toggleRecording = () => {
    if (isRecording) stopRecording();
    else startRecording();
  };

  const { videoRef, camError } = useWebcam();
  const { emotion, ready: faceReady } = useFaceEmotion(videoRef, !camError);

  const lastFaceEmotionRef = useRef(null);
  useEffect(() => {
    if (emotion && emotion !== lastFaceEmotionRef.current) {
      lastFaceEmotionRef.current = emotion;
      const entry = { ts: Date.now(), emotion, source: "face" };
      emotionLogRef.current = [...emotionLogRef.current, entry];
      onEmotionLog?.(emotionLogRef.current);
    }
  }, [emotion, onEmotionLog]);

  const charName  = character?.name ?? "Rustam Nazarov";
  const charColor = character?.color ?? "#2563eb";
  const charInit  = character?.avatar ?? "R";

  return (
    <div className="h-full flex flex-col bg-gradient-to-br from-slate-950 via-blue-950 to-slate-900 text-white font-sans overflow-hidden">
      {/* Status bar */}
      <div className="shrink-0 flex items-center justify-between px-4 py-2 border-b border-blue-900/40 bg-slate-950/60">
        <div className="flex items-center gap-2">
          <ConnectionBadge connected={isConnected} />
        </div>
        <p className="text-xs text-blue-200">{status}</p>
      </div>

      {/* 3-column layout */}
      <div className="flex-1 grid grid-cols-[1fr_1.1fr_320px] min-h-0 overflow-hidden">
        {/* COL 1 — Avatar + mikrofon */}
        <div className="flex flex-col gap-3 p-3 border-r border-blue-900/30 overflow-hidden">
          <div className="rounded-2xl border border-blue-900/50 bg-slate-900/60 backdrop-blur-sm p-3 flex-1 flex flex-col min-h-0">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-blue-400 uppercase tracking-widest">AI Mijoz (Wav2Lip)</span>
              {isSpeaking && (
                <span className="flex items-center gap-1 text-xs text-emerald-400 animate-pulse">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 inline-block" />
                  Gapirmoqda
                </span>
              )}
            </div>
            <div
              className="flex-1 flex flex-col items-center justify-center gap-2"
              style={{
                filter: isSpeaking ? "drop-shadow(0 0 22px rgba(96,165,250,0.55))" : "drop-shadow(0 4px 12px rgba(0,0,0,0.5))",
                transition: "filter 0.4s ease",
              }}
            >
              <div className="w-64 h-64 bg-slate-800 rounded-xl overflow-hidden flex items-center justify-center border border-slate-700">
                {videoUrl ? (
                  <video 
                    src={videoUrl} 
                    className="w-full h-full object-cover" 
                    autoPlay 
                    onEnded={() => { setIsSpeaking(false); setStatus("Tayyor"); }}
                  />
                ) : (
                  <div className="text-slate-500 text-sm">Videoni kutish... (Suhbatni boshlang)</div>
                )}
              </div>
            </div>
            <div className="text-center pb-1">
              <p className="text-white font-semibold text-sm">{charName}</p>
              <p className="text-blue-300 text-xs">
                {character?.description?.split(".")[0] ?? "Premium Mijoz"}
              </p>
            </div>
          </div>

          <div className="rounded-2xl border border-blue-900/50 bg-slate-900/60 backdrop-blur-sm p-3 space-y-2 shrink-0">
            <div className="flex justify-center">
              <MicButton recording={isRecording} disabled={!isConnected} onClick={toggleRecording} size="lg" />
            </div>
            <p className="text-center text-xs text-slate-500">
              {isRecording ? "To'xtatish uchun bosing" : "Gapirishni boshlash"}
            </p>
          </div>
        </div>

        {/* COL 2 — Kamera + Suhbat */}
        <div className="flex flex-col gap-3 p-3 border-r border-blue-900/30 overflow-hidden">
          <div className="rounded-2xl border border-blue-900/50 bg-slate-900/60 backdrop-blur-sm overflow-hidden shrink-0">
            <div className="flex items-center justify-between px-3 py-2 border-b border-blue-900/40">
              <span className="text-xs font-semibold text-blue-400 uppercase tracking-widest">Jonli Kamera</span>
              <div className="flex items-center gap-2">
                {!faceReady && !camError && (
                  <span className="text-[10px] text-slate-500 animate-pulse">model yuklanmoqda...</span>
                )}
                <div className={`flex items-center gap-1 text-xs px-2 py-0.5 rounded-full border transition-all duration-500 ${EMOTION_COLORS[emotion]}`}>
                  {EMOTION_ICONS[emotion]} {emotion}
                </div>
              </div>
            </div>
            <div className="relative aspect-video bg-slate-950">
              {camError ? (
                <div className="absolute inset-0 flex items-center justify-center text-slate-500 text-sm">
                  Kameraga ruxsat yo'q
                </div>
              ) : (
                <video ref={videoRef} autoPlay muted playsInline className="w-full h-full object-cover scale-x-[-1]" />
              )}
              {faceReady && !camError && (
                <div className={`absolute bottom-2 left-2 text-xs px-2 py-0.5 rounded-full border backdrop-blur-sm transition-all duration-500 ${EMOTION_COLORS[emotion]}`}>
                  {EMOTION_ICONS[emotion]} {emotion}
                </div>
              )}
              <div className="absolute top-2 right-2 w-2 h-2 rounded-full bg-red-500 animate-pulse" />
            </div>
          </div>

          <div className="rounded-2xl border border-blue-900/50 bg-slate-900 flex flex-col flex-1 min-h-0">
            <div className="px-3 py-2 border-b border-blue-900/50 flex items-center justify-between shrink-0">
              <span className="text-xs font-semibold text-blue-400 uppercase tracking-widest">Suhbat</span>
              <span className="text-xs text-slate-400">{Math.floor(transcript.length / 2)} ta savol-javob</span>
            </div>
            <div className="flex-1 overflow-y-auto p-3 space-y-3 min-h-0">
              {transcript.length === 0 && (
                <p className="text-slate-500 text-sm text-center mt-8">
                  Suhbat boshlanmagan. Mikrofon tugmasini bosing.
                </p>
              )}
              {transcript.map((msg, i) => {
                const isMijoz = msg.role === "assistant";
                const isXodim = msg.role === "user";
                return (
                  <div key={i} className={`flex gap-2 ${isXodim ? "justify-end" : "justify-start"}`}>
                    {isMijoz && (
                      <div className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold shrink-0 mt-1 text-white"
                        style={{ backgroundColor: charColor }}>
                        {charInit}
                      </div>
                    )}
                    <div className={`max-w-[78%] px-3 py-2 rounded-2xl text-sm leading-relaxed ${
                      isXodim
                        ? "bg-blue-600 text-white rounded-br-sm"
                        : "bg-slate-700 text-slate-100 rounded-bl-sm"
                    }`}>
                      {isMijoz && (
                        <p className="text-[11px] text-amber-300 font-semibold mb-1 uppercase tracking-wide">
                          👤 {charName} (mijoz)
                        </p>
                      )}
                      {isXodim && (
                        <p className="text-[11px] text-blue-200 font-semibold mb-1 uppercase tracking-wide text-right">
                          🏦 Siz (xodim)
                        </p>
                      )}
                      <p className="break-words">{msg.text}</p>
                    </div>
                    {isXodim && (
                      <div className="w-7 h-7 rounded-full bg-slate-600 flex items-center justify-center text-xs font-bold shrink-0 mt-1">X</div>
                    )}
                  </div>
                );
              })}
              <div ref={chatBottomRef} />
            </div>
          </div>
        </div>

        {/* COL 3 — Maslahatchi */}
        <CoachChat transcript={transcript} bank={bank} />
      </div>
    </div>
  );
}
