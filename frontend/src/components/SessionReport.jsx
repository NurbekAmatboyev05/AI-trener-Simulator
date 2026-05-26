import { useEffect, useState } from "react";

const SCORE_LABELS = {
  empathy:         "Empatiya",
  accuracy:        "Aniqlik",
  speed:           "Tezlik",
  professionalism: "Professionallik",
};

const SCORE_COLORS = {
  empathy:         "bg-pink-500",
  accuracy:        "bg-blue-500",
  speed:           "bg-yellow-400",
  professionalism: "bg-emerald-500",
};

function ScoreBar({ label, value, color }) {
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-xs">
        <span className="text-slate-300">{label}</span>
        <span className="text-white font-bold">{value}%</span>
      </div>
      <div className="h-2 bg-slate-700 rounded-full overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-700 ${color}`}
          style={{ width: `${value}%` }}
        />
      </div>
    </div>
  );
}

export default function SessionReport({ open, onClose, onRetry, report }) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (open) setTimeout(() => setVisible(true), 50);
    else setVisible(false);
  }, [open]);

  if (!open) return null;

  const { score = 0, skills = {}, duration = 0, turns = 0, xpEarned = 0, taskTitle = "" } = report ?? {};

  const mins = String(Math.floor(duration / 60)).padStart(2, "0");
  const secs = String(duration % 60).padStart(2, "0");

  const grade = score >= 85 ? { label: "Ajoyib!", color: "text-emerald-400" }
    : score >= 65          ? { label: "Yaxshi",  color: "text-blue-400" }
    : score >= 45          ? { label: "O'rta",   color: "text-yellow-400" }
    :                        { label: "Mashq kerak", color: "text-red-400" };

  function exportTxt() {
    const lines = [
      `Bank Simulator — Sessiya Hisoboti`,
      `Sana: ${new Date().toLocaleString("uz-UZ")}`,
      `Topshiriq: ${taskTitle}`,
      `Umumiy ball: ${score}/100 (${grade.label})`,
      `Davomiylik: ${mins}:${secs}`,
      `Muloqot soni: ${turns}`,
      `XP qo'shildi: +${xpEarned}`,
      ``,
      `Ko'nikmalar:`,
      ...Object.entries(skills).map(([k, v]) => `  ${SCORE_LABELS[k] ?? k}: ${v}%`),
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/plain" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `bank-sim-report-${Date.now()}.txt`;
    a.click();
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm"
      onClick={(e) => e.target === e.currentTarget && onClose?.()}
    >
      <div
        className={`w-full max-w-md bg-slate-900 border border-slate-700 rounded-3xl shadow-2xl p-6 transition-all duration-300 ${
          visible ? "scale-100 opacity-100" : "scale-95 opacity-0"
        }`}
      >
        {/* Header */}
        <div className="text-center mb-5">
          <div className="text-5xl mb-2">
            {score >= 85 ? "🏆" : score >= 65 ? "🎯" : score >= 45 ? "📊" : "📚"}
          </div>
          <h2 className="text-white text-xl font-bold">Sessiya yakunlandi!</h2>
          <p className="text-slate-400 text-sm mt-1">{taskTitle}</p>
        </div>

        {/* Big score */}
        <div className="flex items-center justify-center gap-4 mb-5">
          <div className="text-center">
            <div className="text-5xl font-black text-white">{score}</div>
            <div className="text-xs text-slate-400">/ 100</div>
          </div>
          <div className="text-left">
            <div className={`text-lg font-bold ${grade.color}`}>{grade.label}</div>
            <div className="text-xs text-slate-400">{turns} ta muloqot</div>
            <div className="text-xs text-slate-400">⏱ {mins}:{secs}</div>
            <div className="text-xs text-yellow-400 font-semibold">+{xpEarned} XP</div>
          </div>
        </div>

        {/* Skills breakdown */}
        <div className="space-y-2.5 mb-5">
          {Object.entries(SCORE_LABELS).map(([key, label]) => (
            <ScoreBar
              key={key}
              label={label}
              value={skills[key] ?? 0}
              color={SCORE_COLORS[key]}
            />
          ))}
        </div>

        {/* Emotion timeline placeholder */}
        {report?.emotionLog?.length > 0 && (
          <div className="mb-4 p-3 bg-slate-800 rounded-xl">
            <p className="text-xs text-slate-400 font-semibold mb-2">Yuz ifodasi dinamikasi</p>
            <div className="flex gap-1 flex-wrap">
              {report.emotionLog.slice(-20).map((e, i) => (
                <span
                  key={i}
                  className="text-[10px] px-1.5 py-0.5 rounded bg-slate-700 text-slate-300"
                >
                  {e.emotion === "Happy" ? "😊" : e.emotion === "Stressed" ? "😟" : "😐"}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Actions */}
        <div className="flex gap-2">
          <button
            onClick={exportTxt}
            className="flex-1 py-2.5 rounded-xl text-sm font-semibold bg-slate-700 hover:bg-slate-600 text-white transition-colors"
          >
            📄 Eksport
          </button>
          <button
            onClick={onRetry}
            className="flex-1 py-2.5 rounded-xl text-sm font-semibold bg-indigo-600 hover:bg-indigo-500 text-white transition-colors"
          >
            🔄 Qayta
          </button>
          <button
            onClick={onClose}
            className="flex-1 py-2.5 rounded-xl text-sm font-semibold bg-blue-600 hover:bg-blue-500 text-white transition-colors"
          >
            ✅ Tugatish
          </button>
        </div>
      </div>
    </div>
  );
}
