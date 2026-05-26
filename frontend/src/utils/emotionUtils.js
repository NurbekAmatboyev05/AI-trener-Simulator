export const AVATAR_STATE_LABELS = {
  happy:     "Xursand",
  thinking:  "O'ylayapti",
  angry:     "Norozi",
  listening: "Tinglayapti",
};

export const EMOTION_COLORS = {
  Happy:   "bg-emerald-500/20 text-emerald-300 border-emerald-500/40",
  Neutral: "bg-slate-500/20  text-slate-300   border-slate-500/40",
  Stressed:"bg-red-500/20    text-red-300     border-red-500/40",
};
export const EMOTION_ICONS = { Happy: "😊", Neutral: "😐", Stressed: "😤" };

const VALID = new Set(["happy", "thinking", "angry", "listening"]);
export const toAvatarEmotion = (s) => (VALID.has(s) ? s : "thinking");
