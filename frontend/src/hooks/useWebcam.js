/**
 * useWebcam — faqat kamera streamini ochadi va <video> ga ulaydi.
 * Emotsiya aniqlash useFaceEmotion ga ko'chirildi (lokal, server yo'q).
 */
import { useEffect, useRef, useState } from "react";

export function useWebcam() {
  const videoRef  = useRef(null);
  const streamRef = useRef(null);
  const [camError, setCamError] = useState(false);

  useEffect(() => {
    let alive = true;

    navigator.mediaDevices
      .getUserMedia({ video: { width: 640, height: 480, frameRate: 24 }, audio: false })
      .then((stream) => {
        if (!alive) { stream.getTracks().forEach((t) => t.stop()); return; }
        streamRef.current = stream;
        if (videoRef.current) videoRef.current.srcObject = stream;
      })
      .catch(() => { if (alive) setCamError(true); });

    return () => {
      alive = false;
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    };
  }, []);

  return { videoRef, camError };
}
