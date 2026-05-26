// Web Speech API TTS hook
import { useCallback, useEffect, useRef, useState } from "react";

export function useTTS({ lang = "uz-UZ", rate = 0.95, pitch = 1.0 } = {}) {
  const [speaking, setSpeaking] = useState(false);
  const [supported, setSupported] = useState(false);
  const utteranceRef = useRef(null);

  useEffect(() => {
    setSupported(typeof window !== "undefined" && "speechSynthesis" in window);
    return () => { window.speechSynthesis?.cancel(); };
  }, []);

  const speak = useCallback((text) => {
    if (!supported || !text) return;
    window.speechSynthesis.cancel();

    const utter = new SpeechSynthesisUtterance(text);
    // Try to find Uzbek voice, fallback to Russian or default
    const voices = window.speechSynthesis.getVoices();
    const uzVoice = voices.find(v => v.lang.startsWith("uz"))
      ?? voices.find(v => v.lang.startsWith("ru"))
      ?? voices[0];
    if (uzVoice) utter.voice = uzVoice;

    utter.lang  = lang;
    utter.rate  = rate;
    utter.pitch = pitch;
    utter.onstart = () => setSpeaking(true);
    utter.onend   = () => setSpeaking(false);
    utter.onerror = () => setSpeaking(false);

    utteranceRef.current = utter;
    window.speechSynthesis.speak(utter);
  }, [supported, lang, rate, pitch]);

  const cancel = useCallback(() => {
    window.speechSynthesis?.cancel();
    setSpeaking(false);
  }, []);

  return { speak, cancel, speaking, supported };
}
