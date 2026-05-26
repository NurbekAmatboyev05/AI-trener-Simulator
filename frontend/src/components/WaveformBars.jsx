import { useEffect, useRef } from "react";

// Frequency-bar waveform driven by a Web Audio AnalyserNode.
// Must be a module-level component (not defined inside another render body)
// so React can cache refs/effects across renders.
export function WaveformBars({ analyser, barCount = 20 }) {
  const barsRef = useRef(null);
  const rafRef  = useRef(null);

  useEffect(() => {
    if (!analyser || !barsRef.current) return;
    const bars = barsRef.current.children;
    const buf  = new Uint8Array(analyser.frequencyBinCount);
    const step = Math.floor(buf.length / barCount);

    function tick() {
      analyser.getByteFrequencyData(buf);
      for (let i = 0; i < barCount; i++) {
        const v = buf[i * step] / 255;
        bars[i].style.height  = `${8 + v * 40}px`;
        bars[i].style.opacity = String(0.4 + v * 0.6);
      }
      rafRef.current = requestAnimationFrame(tick);
    }
    tick();
    return () => cancelAnimationFrame(rafRef.current);
  }, [analyser, barCount]);

  return (
    <div ref={barsRef} className="flex items-center gap-0.5 h-12">
      {Array.from({ length: barCount }).map((_, i) => (
        <div key={i} className="w-1 rounded-full bg-blue-400" style={{ height: 8 }} />
      ))}
    </div>
  );
}
