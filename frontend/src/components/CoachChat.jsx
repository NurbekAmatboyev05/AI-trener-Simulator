import { useEffect, useRef, useState } from "react";

const API = "http://localhost:8001/api/advisor";

// Hint rules: keyword → reminder text
const HINTS = [
  { keywords: ["foiz", "stavka", "percent"],        text: "📌 Eslatma: Joriy depozit stavkasi yiliga 19–20% (bank turiga qarab). Foiz haqida aniq ma'lumot bering." },
  { keywords: ["ipoteka", "uy kredit"],              text: "📌 Eslatma: Ipoteka uchun boshlang'ich to'lov kamida 30%, muddati 5–20 yil, foiz 7–18%." },
  { keywords: ["hujjat", "dokument", "passport"],   text: "📌 Eslatma: Standart hujjatlar: pasport, STIR, daromad sertifikati (agar kredit bo'lsa)." },
  { keywords: ["aml", "kyc", "tekshir"],            text: "📌 AML/KYC: Yangi mijozni ro'yxatdan o'tkazishda shaxsini va mablag' manbayini tasdiqlash majburiy." },
  { keywords: ["avto", "mashina kredit"],           text: "📌 Eslatma: Avto kredit 12–60 oy, boshlang'ich to'lov 20%+, foiz ~18–24% p.a." },
  { keywords: ["dollar", "valyuta", "konvertatsiya"], text: "📌 Valyuta konvertatsiyasi faqat rasmiy kurs bo'yicha. Naqd valyuta chiqarish limitini tekshiring." },
];

function getHints(text) {
  const lower = (text ?? "").toLowerCase();
  return HINTS.filter(h => h.keywords.some(kw => lower.includes(kw))).map(h => h.text);
}

// "1. ...\n2. ...\n3. ..." formatini variantlar massiviga ajratadi
function parseOptions(text) {
  const lines = text.split("\n").map(l => l.trim()).filter(Boolean);
  const opts = [];
  for (const line of lines) {
    const m = line.match(/^(\d+)\.\s+(.+)/);
    if (m) opts.push(m[2]);
  }
  return opts.length >= 2 ? opts : null;
}

export default function CoachChat({ transcript, bank }) {
  const [messages, setMessages] = useState([
    {
      role: "coach",
      type: "info",
      text: "Mijoz xabar yuborgach, darhol javob variantlari taklif qilinadi.",
    },
  ]);
  const [input,   setInput]   = useState("");
  const [loading, setLoading] = useState(false);
  const bottomRef  = useRef(null);
  const prevLenRef = useRef(0);

  useEffect(() => {
    if (transcript.length <= prevLenRef.current) return;
    prevLenRef.current = transcript.length;

    const last = transcript[transcript.length - 1];
    if (last?.role === "assistant") {
      // Check hints on last assistant message
      const hints = getHints(last.text);
      if (hints.length > 0) {
        setMessages(prev => [...prev, { role: "coach", type: "hint", text: hints[0] }]);
      }
      fetchOptions(transcript);
    }
  }, [transcript]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  async function fetchOptions(conv) {
    setLoading(true);
    try {
      const res = await fetch(API, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          conversation: conv,
          question: "",
          bank_context: bank?.context ?? "",
        }),
      });
      const data = await res.json();
      const opts = parseOptions(data.advice);
      if (opts) {
        setMessages(prev => [...prev, { role: "coach", type: "options", options: opts }]);
      } else {
        setMessages(prev => [...prev, { role: "coach", type: "tip", text: data.advice }]);
      }
    } catch {
      setMessages(prev => [
        ...prev,
        { role: "coach", type: "error", text: "Server bilan bog'lanishda xatolik." },
      ]);
    } finally {
      setLoading(false);
    }
  }

  async function fetchQuestion(question) {
    setLoading(true);
    try {
      const res = await fetch(API, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          conversation: transcript,
          question,
          bank_context: bank?.context ?? "",
        }),
      });
      const data = await res.json();
      setMessages(prev => [...prev, { role: "coach", type: "tip", text: data.advice }]);
    } catch {
      setMessages(prev => [
        ...prev,
        { role: "coach", type: "error", text: "Server bilan bog'lanishda xatolik." },
      ]);
    } finally {
      setLoading(false);
    }
  }

  function handleSend() {
    const q = input.trim();
    if (!q || loading) return;
    setInput("");
    setMessages(prev => [...prev, { role: "user", type: "question", text: q }]);
    fetchQuestion(q);
  }

  function handleKey(e) {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleSend(); }
  }

  return (
    <div className="flex flex-col h-full bg-slate-900 border-l border-blue-900/40">

      {/* Header */}
      <div className="shrink-0 px-3 py-2.5 border-b border-blue-900/40 flex items-center gap-2 bg-slate-950/60">
        <div className="w-7 h-7 rounded-lg bg-indigo-600 flex items-center justify-center text-xs font-bold text-white shrink-0">AI</div>
        <div>
          <p className="text-white text-xs font-bold leading-tight">Maslahatchi</p>
          <p className="text-indigo-400 text-[10px]">Javob variantlari · Real-time</p>
        </div>
        {loading && (
          <div className="ml-auto flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-indigo-400 animate-bounce" style={{ animationDelay: "0ms" }} />
            <span className="w-1.5 h-1.5 rounded-full bg-indigo-400 animate-bounce" style={{ animationDelay: "120ms" }} />
            <span className="w-1.5 h-1.5 rounded-full bg-indigo-400 animate-bounce" style={{ animationDelay: "240ms" }} />
          </div>
        )}
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-2.5 space-y-2.5 min-h-0">
        {messages.map((m, i) => {
          if (m.role === "user") {
            return (
              <div key={i} className="flex gap-1.5 justify-end">
                <div className="max-w-[85%] bg-blue-600 text-white text-xs px-3 py-2 rounded-2xl rounded-br-sm leading-relaxed">
                  {m.text}
                </div>
                <div className="w-5 h-5 rounded-full bg-slate-600 flex items-center justify-center text-[9px] font-bold text-white shrink-0 mt-0.5">S</div>
              </div>
            );
          }

          if (m.type === "hint") {
            return (
              <div key={i} className="flex gap-1.5">
                <div className="max-w-[90%] text-xs px-3 py-2 rounded-xl bg-amber-900/40 border border-amber-700/50 text-amber-200 leading-relaxed">
                  {m.text}
                </div>
              </div>
            );
          }

          if (m.type === "options") {
            return (
              <div key={i} className="space-y-1.5">
                <p className="text-[10px] text-indigo-400 font-semibold uppercase tracking-wider px-1">
                  Javob variantlari
                </p>
                {m.options.map((opt, j) => (
                  <div
                    key={j}
                    className="flex gap-2 items-start bg-slate-800/80 border border-indigo-800/50 hover:border-indigo-500/70 hover:bg-slate-800 rounded-xl px-3 py-2 cursor-default transition-colors"
                  >
                    <span className="shrink-0 w-5 h-5 rounded-full bg-indigo-600 text-white text-[10px] font-bold flex items-center justify-center mt-0.5">
                      {j + 1}
                    </span>
                    <p className="text-slate-200 text-xs leading-relaxed">{opt}</p>
                  </div>
                ))}
              </div>
            );
          }

          if (m.type === "tip" || m.type === "info" || m.type === "error") {
            return (
              <div key={i} className="flex gap-1.5 justify-start">
                <div className="w-5 h-5 rounded-full bg-indigo-600 flex items-center justify-center text-[9px] font-bold text-white shrink-0 mt-0.5">T</div>
                <div className={`max-w-[88%] text-xs px-3 py-2 rounded-2xl rounded-bl-sm leading-relaxed border ${
                  m.type === "error"
                    ? "bg-red-900/30 text-red-300 border-red-800/40"
                    : "bg-slate-700/70 text-slate-300 border-indigo-900/30"
                }`}>
                  {m.text}
                </div>
              </div>
            );
          }

          return null;
        })}

        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <div className="shrink-0 p-2.5 border-t border-blue-900/40">
        <div className="flex gap-2 items-end">
          <textarea
            rows={2}
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={handleKey}
            placeholder="Savol yozing..."
            className="flex-1 resize-none bg-slate-800 text-white text-xs rounded-xl px-3 py-2 border border-slate-700 focus:border-indigo-500 focus:outline-none placeholder-slate-500 leading-relaxed"
          />
          <button
            onClick={handleSend}
            disabled={!input.trim() || loading}
            className="shrink-0 w-8 h-8 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center transition-colors"
          >
            <svg className="w-3.5 h-3.5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
            </svg>
          </button>
        </div>
        <p className="text-slate-600 text-[10px] mt-1 text-center">Enter — yuborish</p>
      </div>
    </div>
  );
}
