import { useEffect, useRef } from "react";

export default function WaveformCanvas({ analyser }) {
  const canvasRef = useRef(null);
  const rafRef    = useRef(null);

  useEffect(() => {
    if (!analyser || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const ctx    = canvas.getContext("2d");
    const buf    = new Uint8Array(analyser.fftSize);

    function draw() {
      analyser.getByteTimeDomainData(buf);
      const W = canvas.width;
      const H = canvas.height;
      ctx.clearRect(0, 0, W, H);
      ctx.lineWidth   = 2;
      ctx.strokeStyle = "rgba(96,165,250,0.85)";
      ctx.shadowColor = "rgba(96,165,250,0.4)";
      ctx.shadowBlur  = 6;
      ctx.beginPath();
      const step = W / buf.length;
      for (let i = 0; i < buf.length; i++) {
        const y = (buf[i] / 255) * H;
        i === 0 ? ctx.moveTo(0, y) : ctx.lineTo(i * step, y);
      }
      ctx.stroke();
      rafRef.current = requestAnimationFrame(draw);
    }
    draw();
    return () => cancelAnimationFrame(rafRef.current);
  }, [analyser]);

  return (
    <canvas
      ref={canvasRef}
      width={480}
      height={64}
      className="w-full h-16 rounded-lg bg-slate-900/60"
    />
  );
}
