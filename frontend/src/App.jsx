import React, { useState } from 'react'
import Simulator         from './components/Simulator'
import VirtualAvatarCall from './VirtualAvatarCall'
import SessionReport     from './components/SessionReport'
import LoginPage         from './pages/LoginPage'
import LeaderboardPage   from './pages/LeaderboardPage'
import AdminPage         from './pages/AdminPage'
import TimerBar          from './components/TimerBar'
import { BANKS }         from './config/banks'
import { CHARACTERS, DIFFICULTY_LABELS } from './config/characters'
import { loadUser, addSession, upsertLeaderboard, getLevel } from './store/userStore'
import './App.css'

const DEFAULT_TASKS = [
  {
    id: 1,
    title: "Yangi muddatli omonat ochish",
    desc: "Mijoz Rustam Nazarov muddatli omonat ochmoqchi. Unga mavjud depozit mahsulotlarini tushuntiring va eng qulay variantni taklif qiling.",
    xp: 150, bank: "turon", characterId: "rustam", difficulty: "easy", duration: 300,
  },
  {
    id: 2,
    title: "Ipoteka krediti maslahat",
    desc: "Mijoz uy sotib olish uchun ipoteka krediti haqida so'ramoqda. Foiz stavkasi, muddati va talab etilgan hujjatlar bo'yicha to'liq ma'lumot bering.",
    xp: 200, bank: "sqb", characterId: "dilnoza", difficulty: "hard", duration: 300,
  },
  {
    id: 3,
    title: "Avto kredit rasmiylashtirish",
    desc: "Mijoz yangi avtomobil uchun kredit olmoqchi. Kredit shartlari, boshlang'ich to'lov va oylik to'lovlarni hisob-kitob qilib tushuntiring.",
    xp: 175, bank: "hayot", characterId: "jasur", difficulty: "easy", duration: 300,
  },
  {
    id: 4,
    title: "Nafaqaxo'r mijozga xizmat",
    desc: "Hamid aka pensiya depoziti ochmoqchi. Sabr bilan, oddiy tilda tushuntirib, eng qulay variantni taklif qiling.",
    xp: 180, bank: "turon", characterId: "hamid", difficulty: "medium", duration: 360,
  },
]

function loadTasks() {
  try {
    const saved = JSON.parse(localStorage.getItem("bank_sim_admin_tasks"))
    if (saved?.length) return saved
  } catch {}
  return DEFAULT_TASKS
}

// ── Skill bar mini component ──────────────────────────────────────────────────
function SkillBar({ label, value }) {
  return (
    <div>
      <div className="flex justify-between text-[10px] mb-0.5">
        <span className="text-slate-400">{label}</span>
        <span className="text-slate-300 font-semibold">{value}%</span>
      </div>
      <div className="h-1.5 bg-slate-700 rounded-full overflow-hidden">
        <div className="h-full bg-blue-500 rounded-full" style={{ width: `${value}%` }} />
      </div>
    </div>
  )
}

export default function App() {
  const [page,       setPage]       = useState('login')   // login | tasks | sim | leaderboard | admin
  const [user,       setUser]       = useState(() => loadUser())
  const [activeTask, setActiveTask] = useState(null)
  const [taskStatus, setTaskStatus] = useState('pending') // pending | active | done
  const [activeTab,  setActiveTab]  = useState('sim')
  const [showReport, setShowReport] = useState(false)
  const [reportData, setReportData] = useState(null)
  const [timedOut,   setTimedOut]   = useState(false)

  // transcript passed up from Simulator for scoring
  const [liveTranscript, setLiveTranscript] = useState([])
  const [sessionStart,   setSessionStart]   = useState(null)
  const [emotionLog,     setEmotionLog]     = useState([])

  const tasks = loadTasks()
  const bank  = activeTask ? BANKS.find(b => b.id === activeTask.bank) ?? BANKS[0] : null
  const char  = activeTask ? CHARACTERS.find(c => c.id === activeTask.characterId) ?? CHARACTERS[0] : null
  const level = user ? getLevel(user.xp) : null

  // ── Login ────────────────────────────────────────────────────────────────────
  if (!user || page === 'login') {
    return <LoginPage onLogin={(u) => { setUser(u); setPage('tasks') }} />
  }

  // ── Pages ────────────────────────────────────────────────────────────────────
  if (page === 'leaderboard') {
    return <LeaderboardPage currentUserId={user.id} onBack={() => setPage('tasks')} />
  }
  if (page === 'admin' && user.role === 'admin') {
    return <AdminPage onBack={() => setPage('tasks')} />
  }

  // ── Session finish ────────────────────────────────────────────────────────────
  async function finishSession(timeoutPenalty = false) {
    setTaskStatus('done')
    const duration = sessionStart ? Math.round((Date.now() - sessionStart) / 1000) : 0

    let skills = { empathy: 60, accuracy: 60, speed: 60, professionalism: 60 }
    let overall = 60
    let feedback = ""

    try {
      const res = await fetch("http://localhost:8001/api/score", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          conversation: liveTranscript,
          bank_context: bank?.context ?? "",
        }),
      })
      const data = await res.json()
      skills  = { empathy: data.empathy, accuracy: data.accuracy, speed: data.speed, professionalism: data.professionalism }
      overall = data.overall ?? Math.round(Object.values(skills).reduce((a,b)=>a+b,0)/4)
      feedback = data.feedback ?? ""
    } catch {}

    if (timeoutPenalty) overall = Math.max(0, overall - 15)

    const xpEarned = Math.round(activeTask.xp * (overall / 100))
    const sessionRecord = {
      taskId: activeTask.id,
      taskTitle: activeTask.title,
      score: overall,
      xpEarned,
      skills,
      duration,
      turns: Math.floor(liveTranscript.length / 2),
      date: new Date().toISOString(),
    }

    const updatedUser = addSession(user, sessionRecord)
    upsertLeaderboard(updatedUser)
    setUser(updatedUser)

    setReportData({ ...sessionRecord, emotionLog, taskTitle: activeTask.title })
    setShowReport(true)
  }

  // ── Task selection ────────────────────────────────────────────────────────────
  if (!activeTask) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 flex flex-col">
        {/* Top nav */}
        <nav className="flex items-center justify-between px-6 py-3 border-b border-slate-800">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center font-black text-white text-sm">AI</div>
            <span className="text-white font-bold">Bank Simulator</span>
          </div>
          <div className="flex items-center gap-2">
            {user.role === 'admin' && (
              <button onClick={() => setPage('admin')}
                className="text-xs text-slate-400 hover:text-white bg-slate-800 px-3 py-1.5 rounded-lg border border-slate-700 transition-colors">
                🛠 Admin
              </button>
            )}
            <button onClick={() => setPage('leaderboard')}
              className="text-xs text-slate-400 hover:text-white bg-slate-800 px-3 py-1.5 rounded-lg border border-slate-700 transition-colors">
              🏆 Reyting
            </button>
            <button onClick={() => { setUser(null); setPage('login') }}
              className="text-xs text-slate-500 hover:text-white transition-colors px-2 py-1.5">
              Chiqish
            </button>
          </div>
        </nav>

        <div className="flex-1 flex gap-6 p-6 max-w-5xl mx-auto w-full">
          {/* Profile sidebar */}
          <div className="w-60 shrink-0 space-y-4">
            <div className="rounded-2xl border border-slate-700 bg-slate-900/60 p-4">
              <div className="flex items-center gap-3 mb-3">
                <div className="w-10 h-10 rounded-full bg-blue-600 flex items-center justify-center font-bold text-white">
                  {user.name.charAt(0)}
                </div>
                <div>
                  <p className="text-white font-semibold text-sm">{user.name}</p>
                  <p className="text-blue-400 text-xs">{level?.name}</p>
                </div>
              </div>
              <div className="mb-2">
                <div className="flex justify-between text-[10px] mb-1">
                  <span className="text-slate-400">Daraja progressi</span>
                  <span className="text-slate-300">{level?.progress}%</span>
                </div>
                <div className="h-1.5 bg-slate-700 rounded-full overflow-hidden">
                  <div className="h-full bg-blue-500 rounded-full transition-all" style={{ width: `${level?.progress}%` }} />
                </div>
                {level?.next && <p className="text-[10px] text-slate-500 mt-1">Keyingi: {level.next}</p>}
              </div>
              <p className="text-yellow-400 text-xs font-bold">⭐ {user.xp} XP</p>
            </div>

            {/* Skills */}
            <div className="rounded-2xl border border-slate-700 bg-slate-900/60 p-4 space-y-2.5">
              <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Ko'nikmalar</p>
              <SkillBar label="Empatiya"        value={user.skills.empathy} />
              <SkillBar label="Aniqlik"         value={user.skills.accuracy} />
              <SkillBar label="Tezlik"          value={user.skills.speed} />
              <SkillBar label="Professionallik" value={user.skills.professionalism} />
            </div>

            {/* Recent sessions */}
            {user.sessions.length > 0 && (
              <div className="rounded-2xl border border-slate-700 bg-slate-900/60 p-4">
                <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">So'nggi sessiyalar</p>
                <div className="space-y-2">
                  {user.sessions.slice(0, 4).map((s, i) => (
                    <div key={i} className="flex justify-between text-xs">
                      <span className="text-slate-400 truncate max-w-[120px]">{s.taskTitle}</span>
                      <span className={`font-bold ${s.score >= 70 ? 'text-emerald-400' : s.score >= 50 ? 'text-yellow-400' : 'text-red-400'}`}>
                        {s.score}%
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Task grid */}
          <div className="flex-1">
            <div className="mb-5">
              <h1 className="text-xl font-bold text-white">Topshiriqni tanlang</h1>
              <p className="text-slate-400 text-sm mt-1">AI mijoz siz bilan suhbatlashadi. Har sessiya baholanadi.</p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {tasks.map((task) => {
                const b = BANKS.find(b => b.id === task.bank) ?? BANKS[0]
                const ch = CHARACTERS.find(c => c.id === task.characterId) ?? CHARACTERS[0]
                const diff = DIFFICULTY_LABELS[task.difficulty] ?? DIFFICULTY_LABELS.easy
                const completed = user.sessions.filter(s => s.taskId === task.id)
                const bestScore = completed.length ? Math.max(...completed.map(s => s.score)) : null
                return (
                  <button
                    key={task.id}
                    onClick={() => { setActiveTask(task); setTaskStatus('pending'); setLiveTranscript([]); setEmotionLog([]) }}
                    className="group relative rounded-2xl border border-slate-700/60 bg-slate-900/80 hover:bg-slate-800/90 p-5 text-left transition-all duration-200 hover:scale-[1.01] hover:border-slate-500 focus:outline-none"
                  >
                    <div className="absolute top-0 left-0 right-0 h-1 rounded-t-2xl" style={{ backgroundColor: b.primary }} />
                    <div className="flex items-start justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-xl flex items-center justify-center font-bold text-xs text-white shrink-0" style={{ backgroundColor: b.primary }}>
                          {b.short}
                        </div>
                        <div>
                          <p className="text-white font-bold text-sm leading-tight">{task.title}</p>
                          <p className="text-xs" style={{ color: b.primary }}>{b.name}</p>
                        </div>
                      </div>
                      {bestScore !== null && (
                        <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded shrink-0 ${
                          bestScore >= 70 ? 'text-emerald-400 bg-emerald-900/40' : 'text-yellow-400 bg-yellow-900/40'
                        }`}>
                          ✓ {bestScore}%
                        </span>
                      )}
                    </div>

                    {/* Character */}
                    <div className="flex items-center gap-1.5 mb-2">
                      <div className="w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold text-white shrink-0"
                        style={{ backgroundColor: ch.color }}>
                        {ch.avatar}
                      </div>
                      <span className="text-xs text-slate-400">{ch.name} · {ch.description}</span>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border ${diff.color}`}>
                        {diff.label}
                      </span>
                      <span className="text-xs text-yellow-400 font-bold">+{task.xp} XP</span>
                      <span className="text-xs text-slate-500">⏱ {Math.round(task.duration / 60)} daq</span>
                    </div>
                  </button>
                )
              })}
            </div>
          </div>
        </div>
      </div>
    )
  }

  // ── Session report modal ──────────────────────────────────────────────────────
  return (
    <div className="flex flex-col h-[100dvh] overflow-hidden">

      <SessionReport
        open={showReport}
        report={reportData}
        onClose={() => { setShowReport(false); setActiveTask(null); setTaskStatus('pending') }}
        onRetry={() => {
          setShowReport(false)
          setTaskStatus('pending')
          setLiveTranscript([])
          setEmotionLog([])
          setSessionStart(null)
        }}
      />

      {/* Header */}
      <nav className="shrink-0 flex items-center justify-between px-4 py-2.5 border-b border-slate-700/60 z-50"
        style={{ background: "rgba(10,12,20,0.95)" }}>

        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg flex items-center justify-center font-bold text-sm text-white"
            style={{ backgroundColor: bank.primary }}>
            {bank.short}
          </div>
          <div>
            <p className="text-white font-bold text-sm leading-tight">{activeTask.title}</p>
            <p className="text-xs" style={{ color: bank.primary }}>{char?.name} · {bank.name}</p>
          </div>
          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ml-1 ${
            taskStatus === 'done'   ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
            : taskStatus === 'active' ? 'bg-blue-500/20 text-blue-300 border-blue-500/40'
            : 'bg-slate-700 text-slate-400 border-slate-600'
          }`}>
            {taskStatus === 'done' ? '✅ Bajarildi' : taskStatus === 'active' ? '🔵 Jarayonda' : '⏳ Boshlanmagan'}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {/* Tab switcher */}
          <div className="flex items-center gap-1 bg-slate-800/80 rounded-xl p-1">
            <button onClick={() => setActiveTab('sim')}
              className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all ${activeTab === 'sim' ? 'bg-white text-slate-900' : 'text-slate-400 hover:text-white'}`}>
              Full Sim
            </button>
            <button onClick={() => setActiveTab('avatar')}
              className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all ${activeTab === 'avatar' ? 'bg-white text-slate-900' : 'text-slate-400 hover:text-white'}`}>
              Yuzma-yuz
            </button>
          </div>

          {/* Timer */}
          {taskStatus === 'active' && (
            <TimerBar
              duration={activeTask.duration ?? 300}
              active={taskStatus === 'active'}
              onTimeout={() => { setTimedOut(true); finishSession(true) }}
            />
          )}

          {/* XP */}
          <span className="text-yellow-400 text-xs font-bold bg-slate-800 px-2 py-1.5 rounded-lg border border-slate-700">
            ⭐ {user.xp}
          </span>

          {taskStatus === 'pending' && (
            <button onClick={() => { setTaskStatus('active'); setSessionStart(Date.now()) }}
              className="text-xs font-semibold bg-blue-600 hover:bg-blue-500 text-white px-3 py-1.5 rounded-lg transition-colors">
              Boshlash
            </button>
          )}
          {taskStatus === 'active' && (
            <button onClick={() => finishSession(false)}
              className="text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white px-3 py-1.5 rounded-lg transition-colors">
              Yakunlash
            </button>
          )}
          <button onClick={() => { setActiveTask(null); setTaskStatus('pending') }}
            className="flex items-center gap-1 text-xs text-slate-400 hover:text-white bg-slate-800 hover:bg-slate-700 px-3 py-1.5 rounded-lg border border-slate-700 transition-colors">
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
            Orqaga
          </button>
        </div>
      </nav>

      {/* Timeout banner */}
      {timedOut && (
        <div className="shrink-0 px-4 py-2 bg-red-900/60 border-b border-red-700 text-center">
          <span className="text-red-300 text-xs font-semibold">⏰ Vaqt tugadi! Ball -15% jarima bilan hisoblandi.</span>
        </div>
      )}

      {/* Task description strip */}
      <div className="shrink-0 px-4 py-1.5 bg-slate-900/60 border-b border-slate-800 flex items-center gap-2">
        <span className="text-slate-500 text-xs">📋</span>
        <span className="text-slate-300 text-xs">{activeTask.desc}</span>
      </div>

      {/* Content */}
      <main className="flex-1 overflow-hidden">
        {activeTab === 'sim'
          ? <Simulator
              bank={bank}
              character={char}
              onTranscriptChange={setLiveTranscript}
              onEmotionLog={setEmotionLog}
            />
          : <VirtualAvatarCall bank={bank} character={char} />
        }
      </main>
    </div>
  )
}
