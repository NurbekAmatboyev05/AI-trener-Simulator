export function ConnectionBadge({ connected }) {
  return (
    <div className={`flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full border ${
      connected ? "border-emerald-500/40 text-emerald-400" : "border-red-500/40 text-red-400"
    }`}>
      <span className={`w-1.5 h-1.5 rounded-full ${connected ? "bg-emerald-400 animate-pulse" : "bg-red-400"}`} />
      {connected ? "Ulandi" : "Ulanmoqda"}
    </div>
  );
}
