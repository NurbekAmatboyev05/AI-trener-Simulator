export function MicButton({ recording, disabled, onClick, size = "md" }) {
  const dim = size === "lg" ? "w-20 h-20" : "w-16 h-16";
  const ico = size === "lg" ? 28 : 22;
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`relative ${dim} rounded-full transition-all duration-200 focus:outline-none focus:ring-4 focus:ring-blue-500/30 disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center ${
        recording
          ? "bg-red-500 hover:bg-red-400 shadow-[0_0_24px_rgba(239,68,68,0.5)]"
          : "bg-blue-600 hover:bg-blue-500 shadow-[0_0_16px_rgba(59,130,246,0.4)]"
      }`}
    >
      {recording && <span className="absolute inset-0 rounded-full bg-red-400/30 animate-ping" />}
      {recording ? (
        <svg width={ico} height={ico} fill="white" viewBox="0 0 24 24">
          <rect x="6" y="6" width="12" height="12" rx="2" />
        </svg>
      ) : (
        <svg width={ico} height={ico} fill="white" viewBox="0 0 24 24">
          <path d="M12 1a4 4 0 0 1 4 4v7a4 4 0 0 1-8 0V5a4 4 0 0 1 4-4zm6.5 10a.5.5 0 0 1 .5.5 7 7 0 0 1-6.5 6.97V21h2.5a.5.5 0 0 1 0 1h-6a.5.5 0 0 1 0-1H11v-2.53A7 7 0 0 1 4.5 11.5a.5.5 0 0 1 1 0 6 6 0 0 0 12 0 .5.5 0 0 1 .5-.5z" />
        </svg>
      )}
    </button>
  );
}
