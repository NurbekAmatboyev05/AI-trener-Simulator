import { useState } from "react";

const STORAGE_KEY = "bank_sim_admin_tasks";

function loadTasks() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) ?? null; }
  catch { return null; }
}

function saveTasks(tasks) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
}

const DEFAULT_TASKS = [
  { id: 1, title: "Yangi muddatli omonat ochish",   bank: "turon", xp: 150, difficulty: "easy",   duration: 300 },
  { id: 2, title: "Ipoteka krediti maslahat",        bank: "sqb",   xp: 200, difficulty: "medium", duration: 300 },
  { id: 3, title: "Avto kredit rasmiylashtirish",    bank: "hayot", xp: 175, difficulty: "easy",   duration: 300 },
];

export default function AdminPage({ onBack }) {
  const [tasks, setTasks] = useState(() => loadTasks() ?? DEFAULT_TASKS);
  const [editing, setEditing] = useState(null); // task object being edited
  const [saved, setSaved] = useState(false);

  function handleSave() {
    saveTasks(tasks);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  }

  function handleEdit(task) {
    setEditing({ ...task });
  }

  function handleUpdate(field, value) {
    setEditing(prev => ({ ...prev, [field]: value }));
  }

  function handleCommit() {
    setTasks(prev => prev.map(t => t.id === editing.id ? editing : t));
    setEditing(null);
  }

  function handleDelete(id) {
    setTasks(prev => prev.filter(t => t.id !== id));
  }

  function handleAdd() {
    const newTask = {
      id: Date.now(),
      title: "Yangi topshiriq",
      bank: "turon",
      xp: 100,
      difficulty: "easy",
      duration: 300,
    };
    setTasks(prev => [...prev, newTask]);
    setEditing(newTask);
  }

  function handleReset() {
    setTasks(DEFAULT_TASKS);
    saveTasks(DEFAULT_TASKS);
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 p-6">
      <div className="max-w-3xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-xl font-bold text-white">🛠 Admin Panel</h1>
            <p className="text-slate-400 text-sm">Topshiriqlar va stsenariylar boshqaruvi</p>
          </div>
          <div className="flex gap-2">
            <button
              onClick={handleReset}
              className="text-xs text-slate-400 hover:text-white bg-slate-800 px-3 py-1.5 rounded-lg border border-slate-700 transition-colors"
            >
              ↺ Standart
            </button>
            <button
              onClick={handleSave}
              className={`text-xs font-semibold px-3 py-1.5 rounded-lg transition-colors ${
                saved
                  ? "bg-emerald-600 text-white"
                  : "bg-blue-600 hover:bg-blue-500 text-white"
              }`}
            >
              {saved ? "✅ Saqlandi" : "💾 Saqlash"}
            </button>
            <button
              onClick={onBack}
              className="text-xs text-slate-400 hover:text-white bg-slate-800 px-3 py-1.5 rounded-lg border border-slate-700 transition-colors"
            >
              ← Orqaga
            </button>
          </div>
        </div>

        {/* Task list */}
        <div className="space-y-3 mb-4">
          {tasks.map(task => (
            <div
              key={task.id}
              className="rounded-2xl border border-slate-700 bg-slate-900/60 px-4 py-3 flex items-center gap-4"
            >
              {editing?.id === task.id ? (
                <div className="flex-1 grid grid-cols-2 gap-3">
                  <div className="col-span-2">
                    <label className="text-[10px] text-slate-400">Sarlavha</label>
                    <input
                      value={editing.title}
                      onChange={e => handleUpdate("title", e.target.value)}
                      className="w-full bg-slate-800 border border-slate-600 text-white text-sm rounded-lg px-3 py-1.5 outline-none focus:border-blue-500 mt-0.5"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-slate-400">Bank</label>
                    <select
                      value={editing.bank}
                      onChange={e => handleUpdate("bank", e.target.value)}
                      className="w-full bg-slate-800 border border-slate-600 text-white text-sm rounded-lg px-3 py-1.5 outline-none mt-0.5"
                    >
                      <option value="turon">Turon Bank</option>
                      <option value="sqb">SQB</option>
                      <option value="hayot">Hayot Bank</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-[10px] text-slate-400">Qiyinlik</label>
                    <select
                      value={editing.difficulty}
                      onChange={e => handleUpdate("difficulty", e.target.value)}
                      className="w-full bg-slate-800 border border-slate-600 text-white text-sm rounded-lg px-3 py-1.5 outline-none mt-0.5"
                    >
                      <option value="easy">Oson</option>
                      <option value="medium">O'rta</option>
                      <option value="hard">Qiyin</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-[10px] text-slate-400">XP</label>
                    <input
                      type="number"
                      value={editing.xp}
                      onChange={e => handleUpdate("xp", Number(e.target.value))}
                      className="w-full bg-slate-800 border border-slate-600 text-white text-sm rounded-lg px-3 py-1.5 outline-none mt-0.5"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-slate-400">Vaqt (soniya)</label>
                    <input
                      type="number"
                      value={editing.duration}
                      onChange={e => handleUpdate("duration", Number(e.target.value))}
                      className="w-full bg-slate-800 border border-slate-600 text-white text-sm rounded-lg px-3 py-1.5 outline-none mt-0.5"
                    />
                  </div>
                  <div className="col-span-2 flex gap-2 justify-end">
                    <button onClick={() => setEditing(null)} className="text-xs text-slate-400 hover:text-white px-3 py-1.5 rounded-lg bg-slate-700">Bekor</button>
                    <button onClick={handleCommit} className="text-xs text-white font-semibold px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500">Saqlash</button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="flex-1">
                    <p className="text-white text-sm font-semibold">{task.title}</p>
                    <div className="flex items-center gap-2 mt-0.5">
                      <span className="text-xs text-slate-400">{task.bank}</span>
                      <span className="text-xs text-yellow-400">+{task.xp} XP</span>
                      <span className="text-xs text-slate-500">⏱ {task.duration}s</span>
                      <span className={`text-[10px] px-1.5 py-0.5 rounded border ${
                        task.difficulty === "hard" ? "text-red-400 border-red-700"
                        : task.difficulty === "medium" ? "text-yellow-400 border-yellow-700"
                        : "text-emerald-400 border-emerald-700"
                      }`}>
                        {task.difficulty === "hard" ? "Qiyin" : task.difficulty === "medium" ? "O'rta" : "Oson"}
                      </span>
                    </div>
                  </div>
                  <div className="flex gap-2 shrink-0">
                    <button onClick={() => handleEdit(task)} className="text-xs text-blue-400 hover:text-blue-300 px-2 py-1 rounded bg-slate-800">✏️ Tahrir</button>
                    <button onClick={() => handleDelete(task.id)} className="text-xs text-red-400 hover:text-red-300 px-2 py-1 rounded bg-slate-800">🗑</button>
                  </div>
                </>
              )}
            </div>
          ))}
        </div>

        <button
          onClick={handleAdd}
          className="w-full py-3 rounded-2xl border border-dashed border-slate-600 text-slate-400 hover:text-white hover:border-slate-400 text-sm transition-colors"
        >
          + Yangi topshiriq qo'shish
        </button>
      </div>
    </div>
  );
}
