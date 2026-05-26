// localStorage-based user store — no external deps

const STORAGE_KEY = "bank_sim_user";

const LEVELS = [
  { name: "Stajyor",   minXp: 0 },
  { name: "Junior",    minXp: 500 },
  { name: "Senior",    minXp: 1200 },
  { name: "Ekspert",   minXp: 2500 },
  { name: "Master",    minXp: 5000 },
];

export function getLevel(xp) {
  let level = LEVELS[0];
  for (const l of LEVELS) {
    if (xp >= l.minXp) level = l;
  }
  const idx = LEVELS.indexOf(level);
  const next = LEVELS[idx + 1];
  const progress = next
    ? Math.round(((xp - level.minXp) / (next.minXp - level.minXp)) * 100)
    : 100;
  return { ...level, next: next?.name ?? null, progress };
}

export function loadUser() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {}
  return null;
}

export function saveUser(user) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(user));
}

export function createUser(name, role = "xodim") {
  const user = {
    id: `u-${Date.now()}`,
    name,
    role,         // "xodim" | "admin"
    xp: 0,
    sessions: [], // [{ taskId, score, date, duration, turns }]
    skills: {
      empathy: 0,
      accuracy: 0,
      speed: 0,
      professionalism: 0,
    },
    createdAt: new Date().toISOString(),
  };
  saveUser(user);
  return user;
}

export function addSession(user, sessionData) {
  const updated = {
    ...user,
    xp: user.xp + (sessionData.xpEarned ?? 0),
    sessions: [sessionData, ...user.sessions].slice(0, 50),
    skills: mergeSkills(user.skills, sessionData.skills ?? {}),
  };
  saveUser(updated);
  return updated;
}

function mergeSkills(old, incoming) {
  const result = { ...old };
  for (const key of Object.keys(result)) {
    if (incoming[key] != null) {
      result[key] = Math.min(100, Math.round((old[key] * 0.8) + (incoming[key] * 0.2)));
    }
  }
  return result;
}

// Simple leaderboard stored separately
const LB_KEY = "bank_sim_leaderboard";

export function loadLeaderboard() {
  try {
    return JSON.parse(localStorage.getItem(LB_KEY)) ?? [];
  } catch { return []; }
}

export function upsertLeaderboard(user) {
  const lb = loadLeaderboard();
  const idx = lb.findIndex(e => e.id === user.id);
  const entry = {
    id: user.id,
    name: user.name,
    xp: user.xp,
    sessions: user.sessions.length,
    avgScore: user.sessions.length
      ? Math.round(user.sessions.reduce((s, r) => s + (r.score ?? 0), 0) / user.sessions.length)
      : 0,
  };
  if (idx >= 0) lb[idx] = entry;
  else lb.push(entry);
  lb.sort((a, b) => b.xp - a.xp);
  localStorage.setItem(LB_KEY, JSON.stringify(lb.slice(0, 50)));
  return lb;
}
