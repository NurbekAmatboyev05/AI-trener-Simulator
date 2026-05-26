import { useEffect, useRef, useState } from "react";

// duration: seconds (default 5 min)
export default function TimerBar({ duration = 300, active = false, onTimeout }) {
  const [remaining, setRemaining] = useState(duration);
  const intervalRef = useRef(null);

  useEffect(() => {
    setRemaining(duration);
  }, [duration]);

  useEffect(() => {
    if (!active) {
      clearInterval(intervalRef.current);
      return;
    }
    intervalRef.current = setInterval(() => {
      setRemaining(prev => {
        if (prev <= 1) {
          clearInterval(intervalRef.current);
          onTimeout?.();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(intervalRef.current);
  }, [active, onTimeout]);

  const pct = Math.max(0, (remaining / duration) * 100);
  const mins = String(Math.floor(remaining / 60)).padStart(2, "0");
  const secs = String(remaining % 60).padStart(2, "0");

  const color = pct > 50
    ? "bg-emerald-500"
    : pct > 20
    ? "bg-yellow-400"
    : "bg-red-500";

  const textColor = pct > 50
    ? "text-emerald-400"
    : pct > 20
    ? "text-yellow-400"
    : "text-red-400 animate-pulse";

  return (
    <div className="flex items-center gap-2 shrink-0">
      <span className={`text-xs font-mono font-bold ${textColor}`}>
        ⏱ {mins}:{secs}
      </span>
      <div className="w-20 h-1.5 bg-slate-700 rounded-full overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-1000 ${color}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
