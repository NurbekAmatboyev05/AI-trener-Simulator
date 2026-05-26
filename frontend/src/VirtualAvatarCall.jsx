import React, { useCallback, useEffect, useRef, useState } from "react";
import RealisticAvatar   from "./components/RealisticAvatar";
import { ConnectionBadge } from "./components/ConnectionBadge";
import { MicButton }     from "./components/MicButton";
import { WaveformBars }  from "./components/WaveformBars";
import { useSimulatorWS } from "./hooks/useSimulatorWS";
import { useWebcam }      from "./hooks/useWebcam";
import { useFaceEmotion } from "./hooks/useFaceEmotion";
import { useAudioRecorder } from "./hooks/useAudioRecorder";
import { playBase64Audio }  from "./utils/audioPlayback";
import { EMOTION_COLORS, EMOTION_ICONS, toAvatarEmotion, AVATAR_STATE_LABELS } from "./utils/emotionUtils";
import CoachChat from "./components/CoachChat";

const SESSION_ID = `vc-${Date.now()}`;

export default function VirtualAvatarCall({ bank, character }) {
  const [isConnected,  setIsConnected]  = useState(false);
  const [isSpeaking,   setIsSpeaking]   = useState(false);
  const [status,       setStatus]       = useState("Ulaning...");
  const [avatarState,  setAvatarState]  = useState("thinking");
  const [transcript,   setTranscript]   = useState([]);
  const [latency,      setLatency]      = useState(null);

  const avatarRef      = useRef(null);
  const chatBottomRef  = useRef(null);
  const avatarStateRef = useRef("thinking");

  const handleMessage = useCallback(async (msg) => {
    switch (msg.type) {
      case "status":
        setStatus(msg.text);
        break;
      case "emotion": {
        const emo = toAvatarEmotion(msg.avatar_state);
        setAvatarState(emo);
        avatarStateRef.current = emo;
        avatarRef.current?.setEmotion(emo);
        break;
      }
      case "transcript":
        setLatency(msg.latency_ms);
        setTranscript((prev) => {
          const entries = [];
          if (msg.user)      entries.push({ role: "user", text: msg.user });
          if (msg.assistant) entries.push({ role: "ai",   text: msg.assistant });
          return [...prev.slice(-29), ...entries];
        });
        break;
      case "audio_response":
        setIsSpeaking(true);
        setStatus("🔊 Rustam gapirmoqda...");
        avatarRef.current?.setEmotion("listening");
        try {
          await playBase64Audio(msg.data, (an) => avatarRef.current?.setAnalyser(an));
        } finally {
          setIsSpeaking(false);
          avatarRef.current?.setAnalyser(null);
          avatarRef.current?.setEmotion(avatarStateRef.current);
          setStatus("🎤 Tinglayapman...");
        }
        break;
      case "error":
        setStatus(`❌ ${msg.message}`);
        break;
    }
  }, []);

  const { sendAudio, sendControl } = useSimulatorWS({
    sessionId: SESSION_ID,
    onMessage: handleMessage,
    onOpen:  () => {
      setIsConnected(true);
      setStatus("✅ Ulandi — gapira boshlang!");
      if (bank) sendControl("set_bank", { bankId: bank.id, bankName: bank.name, bankContext: bank.context });
      if (character) sendControl("set_character", { characterId: character.id, characterName: character.name });
    },
    onClose: () => { setIsConnected(false); setStatus("🔌 Qayta ulanmoqda..."); },
  });

  const { videoRef, camError } = useWebcam();
  const { emotion: userEmotion, ready: faceReady } = useFaceEmotion(videoRef, !camError);

  const { isRecording, analyser, toggle } = useAudioRecorder({
    sendAudio,
    sendControl,
    fftSize: 512,
    onStart: () => { setStatus("🎤 Tinglayapman..."); avatarRef.current?.setEmotion("listening"); },
    onStop:  () => { setStatus("⏳ Tahlil qilinmoqda..."); avatarRef.current?.setEmotion("thinking"); },
  });

  useEffect(() => {
    chatBottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [transcript]);

  const avatarEmo = avatarState;

  return (
    <div className="flex h-full bg-gradient-to-br from-slate-950 via-blue-950 to-slate-900 text-white font-sans overflow-hidden">

      {/* Header */}
      <div className="shrink-0 flex items-center justify-between px-5 py-2.5 bg-slate-950/80 border-b border-blue-900/40 backdrop-blur-sm">
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-lg bg-blue-700 flex items-center justify-center text-xs font-bold">KB</div>
          <div>
            <p className="text-sm font-semibold leading-tight">AI Yuzma-yuz Muloqot</p>
            <p className="text-xs text-blue-400">Rustam Nazarov — Premium Mijoz Simulyatsiyasi</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          {latency && (
            <span className="text-xs text-slate-400 bg-slate-800/80 px-2 py-1 rounded">
              RTT {latency}ms
            </span>
          )}
          <ConnectionBadge connected={isConnected} />
        </div>
      </div>

      {/* Main split */}
      <div className="flex-1 flex flex-col md:flex-row gap-3 p-3 min-h-0 overflow-hidden">

        {/* LEFT: AI Avatar */}
        <div className="flex-1 flex flex-col rounded-2xl border border-blue-900/50 bg-slate-900/60 backdrop-blur-sm overflow-hidden min-h-0">
          <div className="shrink-0 flex items-center justify-between px-4 py-2.5 border-b border-blue-900/40">
            <span className="text-xs font-semibold text-blue-400 uppercase tracking-widest">AI Mijoz Avatar</span>
            <span className="text-xs px-2 py-0.5 rounded-full bg-blue-900/40 text-blue-300">
              {AVATAR_STATE_LABELS[avatarEmo] ?? AVATAR_STATE_LABELS.thinking}
            </span>
          </div>

          <div className="flex-1 flex flex-col items-center justify-center gap-3 p-4 min-h-0">
            <div
              style={{
                filter: isSpeaking
                  ? "drop-shadow(0 0 28px rgba(96,165,250,0.65))"
                  : "drop-shadow(0 4px 16px rgba(0,0,0,0.6))",
                transition: "filter 0.5s ease",
              }}
              className="relative"
            >
              {isSpeaking && (
                <div className="absolute inset-0 rounded-full border-2 border-blue-400/40 animate-ping scale-110" />
              )}
              <div className="w-52 h-60 md:w-56 md:h-64">
                <RealisticAvatar ref={avatarRef} emotion={avatarEmo} />
              </div>
            </div>

            <div className="text-center">
              <p className="font-bold text-base text-white">{character?.name ?? "Rustam Nazarov"}</p>
              <p className="text-xs text-blue-300">{character?.description?.split(".")[0] ?? "Premium Mijoz"}</p>
            </div>

            <p className="text-sm text-blue-200 text-center px-4 min-h-5">{status}</p>

            <div className="flex flex-col items-center gap-2 w-full">
              {isRecording && analyser && <WaveformBars analyser={analyser} />}
              <MicButton recording={isRecording} disabled={!isConnected} onClick={toggle} />
              <p className="text-xs text-slate-500">
                {isRecording ? "To'xtatish uchun bosing" : "Gapirishni boshlash"}
              </p>
            </div>
          </div>
        </div>

        {/* RIGHT: Webcam + chat */}
        <div className="flex-1 flex flex-col gap-3 min-h-0 overflow-hidden">

          {/* Webcam */}
          <div className="rounded-2xl border border-blue-900/50 bg-slate-900/60 backdrop-blur-sm overflow-hidden">
            <div className="flex items-center justify-between px-4 py-2.5 border-b border-blue-900/40">
              <span className="text-xs font-semibold text-blue-400 uppercase tracking-widest">Jonli Kamera</span>
              <div className="flex items-center gap-2">
                {!faceReady && !camError && (
                  <span className="text-[10px] text-slate-500 animate-pulse">model yuklanmoqda...</span>
                )}
                <div className={`text-xs px-2 py-0.5 rounded-full border transition-all duration-500 ${EMOTION_COLORS[userEmotion] ?? EMOTION_COLORS.Neutral}`}>
                  {EMOTION_ICONS[userEmotion] ?? "😐"} {userEmotion}
                </div>
                <div className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
              </div>
            </div>
            <div className="relative aspect-video bg-slate-950">
              {camError ? (
                <div className="absolute inset-0 flex flex-col items-center justify-center text-slate-500 gap-2">
                  <svg className="w-10 h-10" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
                      d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636" />
                  </svg>
                  <p className="text-sm">Kameraga ruxsat yo'q</p>
                </div>
              ) : (
                <video ref={videoRef} autoPlay muted playsInline
                  className="w-full h-full object-cover scale-x-[-1]" />
              )}
              {!camError && (
                <div className="absolute inset-4 border-2 border-dashed border-teal-400/60 rounded-xl pointer-events-none">
                  <div className="absolute top-0  left-0  w-4 h-4 border-t-2 border-l-2 border-teal-400 -mt-px -ml-px rounded-tl" />
                  <div className="absolute top-0  right-0 w-4 h-4 border-t-2 border-r-2 border-teal-400 -mt-px -mr-px rounded-tr" />
                  <div className="absolute bottom-0 left-0  w-4 h-4 border-b-2 border-l-2 border-teal-400 -mb-px -ml-px rounded-bl" />
                  <div className="absolute bottom-0 right-0 w-4 h-4 border-b-2 border-r-2 border-teal-400 -mb-px -mr-px rounded-br" />
                </div>
              )}
            </div>
          </div>

          {/* Chat transcript */}
          <div className="flex-1 flex flex-col rounded-2xl border border-blue-900/50 bg-slate-900 overflow-hidden min-h-0">
            <div className="shrink-0 px-4 py-2.5 border-b border-blue-900/50 flex items-center justify-between">
              <span className="text-xs font-semibold text-blue-400 uppercase tracking-widest">Suhbat</span>
              <span className="text-xs text-slate-400">{Math.floor(transcript.length / 2)} ta javob</span>
            </div>
            <div className="flex-1 overflow-y-auto p-3 space-y-3 min-h-0">
              {transcript.length === 0 && (
                <p className="text-slate-500 text-sm text-center mt-8">
                  Mikrofon tugmasini bosib gapiring
                </p>
              )}
              {transcript.map((m, i) => (
                <div key={i} className={`flex gap-2 ${m.role === "user" ? "justify-end" : "justify-start"}`}>
                  {m.role === "ai" && (
                    <div className="w-7 h-7 rounded-full bg-blue-700 flex items-center justify-center text-xs font-bold shrink-0 mt-1">
                      R
                    </div>
                  )}
                  <div className={`max-w-[75%] px-4 py-2.5 rounded-2xl text-sm leading-relaxed ${
                    m.role === "user"
                      ? "bg-blue-600 text-white rounded-br-sm"
                      : "bg-slate-700 text-slate-100 rounded-bl-sm"
                  }`}>
                    {m.role === "ai" && (
                      <p className="text-[11px] text-blue-300 font-semibold mb-1 uppercase tracking-wide">Rustam</p>
                    )}
                    {m.role === "user" && (
                      <p className="text-[11px] text-blue-200 font-semibold mb-1 uppercase tracking-wide text-right">Siz</p>
                    )}
                    <p className="break-words">{m.text}</p>
                  </div>
                  {m.role === "user" && (
                    <div className="w-7 h-7 rounded-full bg-slate-600 flex items-center justify-center text-xs font-bold shrink-0 mt-1">
                      S
                    </div>
                  )}
                </div>
              ))}
              <div ref={chatBottomRef} />
            </div>
          </div>
        </div>
      </div>

      {/* Maslahatchi panel */}
      <div className="w-80 shrink-0 h-full">
        <CoachChat transcript={transcript} bank={bank} />
      </div>
    </div>
  );
}
