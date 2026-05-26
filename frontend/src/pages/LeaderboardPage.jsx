import { useEffect, useState } from "react";
import { loadLeaderboard } from "../store/userStore";

const MEDALS = ["🥇", "🥈", "🥉"];

export default function LeaderboardPage({ currentUserId, onBack }) {
  const [entries, setEntries] = useState([]);
  const [period, setPeriod] = useState("all"); // all | week | month

  useEffect(() => {
    setEntries(loadLeaderboard());
  }, []);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 p-6">
      <div className="max-w-2xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-xl font-bold text-white">🏆 Reyting</h1>
            <p className="text-slate-400 text-sm">Top bank xodimlari</p>
          </div>
          <button
            onClick={onBack}
            className="text-xs text-slate-400 hover:text-white bg-slate-800 px-3 py-1.5 rounded-lg border border-slate-700 transition-colors"
          >
            ← Orqaga
          </button>
        </div>

        {/* Period tabs */}
        <div className="flex gap-1 bg-slate-800 p-1 rounded-xl mb-4 w-fit">
          {[
            { val: "all",   label: "Barcha vaqt" },
            { val: "month", label: "Oy" },
            { val: "week",  label: "Hafta" },
          ].map(opt => (
            <button
              key={opt.val}
              onClick={() => setPeriod(opt.val)}
              className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                period === opt.val ? "bg-blue-600 text-white" : "text-slate-400 hover:text-white"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {/* Table */}
        {entries.length === 0 ? (
          <div className="text-center py-16 text-slate-500">
            <div className="text-4xl mb-3">📋</div>
            <p className="text-sm">Hali hech kim ro'yxatga olinmagan.</p>
            <p className="text-xs mt-1">Topshiriqni yakunlang va xp to'plang!</p>
          </div>
        ) : (
          <div className="space-y-2">
            {entries.map((entry, idx) => (
              <div
                key={entry.id}
                className={`flex items-center gap-4 rounded-2xl border px-4 py-3 transition-colors ${
                  entry.id === currentUserId
                    ? "border-blue-500 bg-blue-500/10"
                    : "border-slate-700/60 bg-slate-900/60"
                }`}
              >
                {/* Rank */}
                <div className="w-8 text-center text-lg shrink-0">
                  {idx < 3 ? MEDALS[idx] : <span className="text-slate-500 text-sm font-bold">{idx + 1}</span>}
                </div>

                {/* Avatar */}
                <div className="w-9 h-9 rounded-full bg-blue-700 flex items-center justify-center text-sm font-bold text-white shrink-0">
                  {entry.name.charAt(0)}
                </div>

                {/* Name + stats */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-white text-sm font-semibold truncate">{entry.name}</span>
                    {entry.id === currentUserId && (
                      <span className="text-[10px] text-blue-400 font-semibold bg-blue-500/20 px-1.5 py-0.5 rounded">Siz</span>
                    )}
                  </div>
                  <div className="text-xs text-slate-400">{entry.sessions} ta sessiya · o'rtacha {entry.avgScore}%</div>
                </div>

                {/* XP */}
                <div className="text-yellow-400 font-bold text-sm shrink-0">
                  ⭐ {entry.xp}
                </div>
              </div>
            ))}
          </div>
        )}

        <p className="mt-8 text-center text-xs text-slate-600">
          Reyting qurilma ichidagi ma'lumotlarga asoslangan
        </p>
      </div>
    </div>
  );
}
