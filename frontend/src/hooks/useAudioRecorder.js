import { useCallback, useEffect, useRef, useState } from "react";

export function useAudioRecorder({ sendAudio, sendControl, onStart, onStop, fftSize = 512 }) {
  const [isRecording, setIsRecording] = useState(false);
  const [analyser,    setAnalyser]    = useState(null);
  const streamRef      = useRef(null);
  const ctxRef         = useRef(null);
  const recorderRef    = useRef(null);
  const recognitionRef = useRef(null);
  const transcriptRef  = useRef("");

  const start = useCallback(async () => {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    streamRef.current = stream;
    ctxRef.current    = new (window.AudioContext || window.webkitAudioContext)();
    const src = ctxRef.current.createMediaStreamSource(stream);
    const an  = ctxRef.current.createAnalyser();
    an.fftSize = fftSize;
    src.connect(an);
    setAnalyser(an);

    // MediaRecorder: keeps waveform visualisation working
    const mr = new MediaRecorder(stream, { mimeType: "audio/webm;codecs=opus" });
    mr.ondataavailable = (e) => {
      if (e.data.size > 0) e.data.arrayBuffer().then((ab) => sendAudio(ab));
    };
    mr.start(250);
    recorderRef.current = mr;

    // SpeechRecognition: captures what the user actually says
    transcriptRef.current = "";
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SR) {
      const rec = new SR();
      rec.lang = "uz-UZ";
      rec.continuous = true;
      rec.interimResults = false;
      rec.onresult = (e) => {
        for (let i = e.resultIndex; i < e.results.length; i++) {
          if (e.results[i].isFinal) {
            transcriptRef.current += e.results[i][0].transcript + " ";
          }
        }
      };
      rec.onerror = (err) => {
        // "no-speech" is normal — just means silence, not an error
        if (err.error !== "no-speech") console.warn("[SR]", err.error);
      };
      try { rec.start(); } catch {}
      recognitionRef.current = rec;
    }

    setIsRecording(true);
    onStart?.();
  }, [sendAudio, sendControl, fftSize, onStart]);

  const stop = useCallback(() => {
    if (recognitionRef.current) {
      recognitionRef.current.onend = () => {
        const finalText = transcriptRef.current.trim();
        if (finalText) sendControl("user_text", { text: finalText });
        else           sendControl("end_utterance");
        recognitionRef.current = null;
      };
      recognitionRef.current.stop();
    } else {
      const text = transcriptRef.current.trim();
      if (text) sendControl("user_text", { text });
      else      sendControl("end_utterance");
    }

    if (recorderRef.current?.state !== "inactive") recorderRef.current.stop();
    streamRef.current?.getTracks().forEach((t) => t.stop());
    ctxRef.current?.close();
    setAnalyser(null);
    setIsRecording(false);
    onStop?.();
  }, [sendControl, onStop]);

  const stopRef = useRef(stop);
  useEffect(() => { stopRef.current = stop; }, [stop]);
  useEffect(() => () => { if (isRecording) stopRef.current(); }, []);

  const toggle = useCallback(() => {
    isRecording ? stop() : start();
  }, [isRecording, start, stop]);

  return { isRecording, analyser, start, stop, toggle };
}
