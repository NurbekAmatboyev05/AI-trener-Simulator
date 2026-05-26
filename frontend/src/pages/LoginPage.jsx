import { useState } from "react";
import { createUser, loadUser } from "../store/userStore";

export default function LoginPage({ onLogin }) {
  const [name, setName] = useState("");
  const [role, setRole] = useState("xodim");
  const [error, setError] = useState("");

  function handleSubmit(e) {
    e.preventDefault();
    const trimmed = name.trim();
    if (trimmed.length < 2) { setError("Ism kamida 2 ta harf bo'lishi kerak"); return; }
    const user = createUser(trimmed, role);
    onLogin(user);
  }

  function handleGuest() {
    const existing = loadUser();
    if (existing) onLogin(existing);
    else {
      const user = createUser("Mehmon", "xodim");
      onLogin(user);
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-blue-950 to-slate-900 flex items-center justify-center p-6">
      <div className="w-full max-w-sm">
        {/* Logo */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-blue-600 text-2xl font-black text-white mb-4 shadow-lg shadow-blue-900/50">
            AI
          </div>
          <h1 className="text-2xl font-bold text-white">Bank Simulator</h1>
          <p className="text-slate-400 text-sm mt-2">Bank xodimlarini o'qitish platformasi</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs text-slate-400 mb-1.5 font-semibold">Ism Familiya</label>
            <input
              type="text"
              value={name}
              onChange={e => { setName(e.target.value); setError(""); }}
              placeholder="Masalan: Alisher Karimov"
              className="w-full bg-slate-800 border border-slate-600 focus:border-blue-500 text-white rounded-xl px-4 py-3 text-sm outline-none transition-colors placeholder-slate-500"
              autoFocus
            />
            {error && <p className="text-red-400 text-xs mt-1">{error}</p>}
          </div>

          <div>
            <label className="block text-xs text-slate-400 mb-1.5 font-semibold">Rol</label>
            <div className="grid grid-cols-2 gap-2">
              {[
                { value: "xodim", label: "👤 Xodim", desc: "Mashq qilish" },
                { value: "admin", label: "🛠 Admin",  desc: "Boshqarish" },
              ].map(opt => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setRole(opt.value)}
                  className={`p-3 rounded-xl border text-left transition-all ${
                    role === opt.value
                      ? "border-blue-500 bg-blue-500/20 text-white"
                      : "border-slate-700 bg-slate-800 text-slate-400 hover:border-slate-500"
                  }`}
                >
                  <div className="text-sm font-semibold">{opt.label}</div>
                  <div className="text-[11px] opacity-70">{opt.desc}</div>
                </button>
              ))}
            </div>
          </div>

          <button
            type="submit"
            className="w-full py-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold text-sm transition-colors shadow-lg shadow-blue-900/40"
          >
            Kirish →
          </button>
        </form>

        <div className="mt-3 text-center">
          <button
            onClick={handleGuest}
            className="text-xs text-slate-500 hover:text-slate-300 transition-colors"
          >
            Avvalgi sessiyani davom ettirish
          </button>
        </div>

        <p className="mt-8 text-center text-xs text-slate-600">
          Barcha ma'lumotlar faqat qurilmangizda saqlanadi
        </p>
      </div>
    </div>
  );
}
