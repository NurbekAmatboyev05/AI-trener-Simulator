/**
 * useFaceEmotion — brauzerda lokal yuz mimikasini aniqlaydi (face-api.js).
 * Serverga hech narsa yubormaydi → real-time, lag yo'q.
 *
 * @param {React.RefObject} videoRef   — <video> elementi ref'i
 * @param {boolean}         enabled    — false bo'lsa animatsiya to'xtaydi
 * @returns {{ emotion, scores, ready }}
 *   emotion: "Happy" | "Neutral" | "Stressed"
 *   scores:  { happy, neutral, angry, sad, ... }
 *   ready:   modellar yuklangandan keyin true
 */
import { useEffect, useRef, useState } from "react";
import * as faceapi from "face-api.js";

// DeepFace → bizning 3 ta holat
const EXPRESSION_MAP = {
  happy:     "Happy",
  surprised: "Happy",
  neutral:   "Neutral",
  disgusted: "Stressed",
  sad:       "Stressed",
  angry:     "Stressed",
  fearful:   "Stressed",
};

const MODELS_PATH = "/models";
const INTERVAL_MS = 400;   // tezroq yangilanish (ilgari 500ms + server latency)

export function useFaceEmotion(videoRef, enabled = true) {
  const [ready,   setReady]   = useState(false);
  const [emotion, setEmotion] = useState("Neutral");
  const [scores,  setScores]  = useState({});
  const timerRef = useRef(null);
  const lastRef  = useRef("Neutral");   // same-value guard

  // Modellarni bir marta yuklash
  useEffect(() => {
    let cancelled = false;
    (async () => {
      await Promise.all([
        faceapi.nets.tinyFaceDetector.loadFromUri(MODELS_PATH),
        faceapi.nets.faceExpressionNet.loadFromUri(MODELS_PATH),
      ]);
      if (!cancelled) setReady(true);
    })();
    return () => { cancelled = true; };
  }, []);

  // Har INTERVAL_MS ms da videodan emotsiya olamiz
  useEffect(() => {
    if (!ready || !enabled) return;

    timerRef.current = setInterval(async () => {
      const v = videoRef.current;
      if (!v || v.readyState < 2 || v.videoWidth === 0) return;

      try {
        const result = await faceapi
          .detectSingleFace(v, new faceapi.TinyFaceDetectorOptions({ scoreThreshold: 0.4 }))
          .withFaceExpressions();

        if (!result) return;

        const exps = result.expressions;
        // Eng yuqori ifoda
        const dominant = Object.entries(exps).reduce(
          (a, b) => (b[1] > a[1] ? b : a),
          ["neutral", 0]
        )[0];

        const mapped = EXPRESSION_MAP[dominant] ?? "Neutral";

        // Faqat o'zgarganda state yangilash (no-op guard)
        if (mapped !== lastRef.current) {
          lastRef.current = mapped;
          setEmotion(mapped);
          setScores(
            Object.fromEntries(
              Object.entries(exps).map(([k, v]) => [k, Math.round(v * 100)])
            )
          );
        }
      } catch {
        // Silent — yuz ko'rinmasa yoki model xato bersa e'tibor bermaymiz
      }
    }, INTERVAL_MS);

    return () => clearInterval(timerRef.current);
  }, [ready, enabled, videoRef]);

  return { emotion, scores, ready };
}
