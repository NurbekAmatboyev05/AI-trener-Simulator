import { BANKS } from "../config/banks";

export default function BankSelector({ onSelect }) {
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 flex flex-col items-center justify-center p-6">
      {/* Header */}
      <div className="text-center mb-10">
        <div className="inline-flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-xl bg-blue-600 flex items-center justify-center font-bold text-lg">AI</div>
          <span className="text-white font-bold text-xl">Bank Simulator</span>
        </div>
        <h1 className="text-2xl font-bold text-white mb-2">Bankni tanlang</h1>
        <p className="text-slate-400 text-sm max-w-md">
          Simulyatsiya qilmoqchi bo'lgan bankni tanlang. Rustam Nazarov o'sha bank xodimi bilan suhbatlashadi.
        </p>
      </div>

      {/* Bank cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 w-full max-w-2xl">
        {BANKS.map((bank) => (
          <button
            key={bank.id}
            onClick={() => onSelect(bank)}
            className="group relative rounded-2xl border border-slate-700/60 bg-slate-900/80 hover:bg-slate-800/90 backdrop-blur-sm p-6 text-left transition-all duration-200 hover:scale-[1.02] hover:border-slate-500 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-slate-950"
            style={{ focusRingColor: bank.primary }}
          >
            {/* Color accent bar */}
            <div
              className="absolute top-0 left-0 right-0 h-1 rounded-t-2xl"
              style={{ backgroundColor: bank.primary }}
            />

            {/* Logo badge + name */}
            <div className="flex items-center gap-3 mb-4">
              <div
                className="w-11 h-11 rounded-xl flex items-center justify-center font-bold text-sm text-white shrink-0"
                style={{ backgroundColor: bank.primary }}
              >
                {bank.short}
              </div>
              <div>
                <p className="text-white font-bold text-base leading-tight">{bank.name}</p>
                <p className="text-xs" style={{ color: bank.primary }}>{bank.tagline}</p>
              </div>
            </div>

            {/* Products */}
            <div className="flex flex-wrap gap-1.5">
              {bank.products.slice(0, 3).map((p) => (
                <span
                  key={p}
                  className="text-[11px] px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 border border-slate-700"
                >
                  {p}
                </span>
              ))}
              {bank.products.length > 3 && (
                <span className="text-[11px] px-2 py-0.5 rounded-full bg-slate-800 text-slate-500 border border-slate-700">
                  +{bank.products.length - 3}
                </span>
              )}
            </div>

            {/* Arrow */}
            <div className="absolute right-5 top-1/2 -translate-y-1/2 text-slate-600 group-hover:text-slate-300 transition-colors text-lg">
              →
            </div>
          </button>
        ))}
      </div>

      <p className="mt-8 text-xs text-slate-600">
        Barcha ma'lumotlar sintetik · DLP himoyasi faol
      </p>
    </div>
  );
}
