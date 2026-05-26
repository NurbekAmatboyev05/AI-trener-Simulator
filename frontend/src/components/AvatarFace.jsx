/**
 * AvatarFace — realistic SVG talking head with:
 *   - Lip sync driven by Web Audio AnalyserNode
 *   - Realistic blink (random 3-6s interval, 140ms duration)
 *   - Emotion expressions: happy / thinking / angry / listening
 *   - Smooth lerp transitions between all states
 *
 * Imperative API via forwardRef:
 *   ref.current.setAnalyser(analyser | null)
 *   ref.current.setEmotion('happy' | 'thinking' | 'angry' | 'listening')
 */
import React, { useEffect, useRef, useImperativeHandle, forwardRef } from "react";

// ── Palette ──────────────────────────────────────────────────────────────────
const C = {
  skinLight: "#D4976A",
  skinBase:  "#C07848",
  skinDark:  "#9A5A2C",
  skinShadow:"#7A4020",
  hair:      "#1A0C02",
  hairHigh:  "#3D1E08",
  iris:      "#4A2800",
  irisMid:   "#8B5030",
  pupil:     "#0D0500",
  brow:      "#2A1200",
  lipTop:    "#A85440",
  lipBot:    "#BE6A55",
  lipLine:   "#7A2E18",
  teeth:     "#F2EFE9",
  white:     "#F8F6F2",
  shirt:     "#F9FAFB",
  tie:       "#1E3A8A",
  tieStripe: "#2563EB",
};

// ── Expression parameters ─────────────────────────────────────────────────────
// lBrowY/rBrowY: vertical offset of brow base (negative = raise, positive = lower)
// lBrowAngle/rBrowAngle: inner-end tilt (positive = inner-end drops = angry/worried)
// mouthCurve: mouth corner vertical offset (positive = smile, negative = frown)
// squint: eyelid closure fraction 0-1
// cheek: cheek blush opacity 0-1
const EXPR = {
  happy:     { lBrowY:-5, rBrowY:-5, lBrowAngle:-8,  rBrowAngle:8,   mouthCurve: 13, squint:0.22, cheek:0.38 },
  thinking:  { lBrowY:-2, rBrowY: 0, lBrowAngle:-4,  rBrowAngle:12,  mouthCurve:  1, squint:0,    cheek:0    },
  angry:     { lBrowY: 5, rBrowY: 5, lBrowAngle: 18, rBrowAngle:-18, mouthCurve:-10, squint:0.3,  cheek:0    },
  listening: { lBrowY: 0, rBrowY: 0, lBrowAngle:  0, rBrowAngle: 0,  mouthCurve:  2, squint:0,    cheek:0    },
};

// ── Component ─────────────────────────────────────────────────────────────────
const AvatarFace = forwardRef(function AvatarFace({ emotion = "thinking" }, ref) {
  const svgRef     = useRef(null);
  const analyserRef= useRef(null);
  const rafRef     = useRef(null);

  // Mutable animation state — direct DOM updates, no React re-render
  const S = useRef({
    mouthOpen:    0,
    targetOpen:   0,
    blinkVal:     0,
    isBlinking:   false,
    blinkStart:   0,
    nextBlink:    Date.now() + 3000,
    cur:          { ...EXPR.thinking },
    tgt:          { ...EXPR.thinking },
  });

  // Imperative API
  useImperativeHandle(ref, () => ({
    setAnalyser: (an) => { analyserRef.current = an; },
    setEmotion:  (e)  => { S.current.tgt = EXPR[e] ?? EXPR.thinking; },
  }), []);

  // Sync prop → target
  useEffect(() => {
    S.current.tgt = EXPR[emotion] ?? EXPR.thinking;
  }, [emotion]);

  // ── rAF animation loop ────────────────────────────────────────────────────
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;

    // Cache all animated element references once — avoids ~600 querySelector/s at 60fps
    const E = {
      mouthInner:  svg.getElementById("mouth-inner"),
      mouthTeeth:  svg.getElementById("mouth-teeth"),
      mouthUpper:  svg.getElementById("mouth-upper"),
      mouthLower:  svg.getElementById("mouth-lower"),
      mouthLine:   svg.getElementById("mouth-line"),
      cheekL:      svg.getElementById("cheek-l"),
      cheekR:      svg.getElementById("cheek-r"),
      browL:       svg.getElementById("brow-l"),
      browR:       svg.getElementById("brow-r"),
      lidL:        svg.getElementById("lid-curtain-l"),
      lidR:        svg.getElementById("lid-curtain-r"),
    };

    function lerp(a, b, t) { return a + (b - a) * t; }

    function getRMS() {
      const an = analyserRef.current;
      if (!an) return 0;
      const buf = new Uint8Array(an.frequencyBinCount);
      an.getByteTimeDomainData(buf);
      let sum = 0;
      for (let i = 0; i < buf.length; i++) {
        const v = (buf[i] - 128) / 128;
        sum += v * v;
      }
      return Math.sqrt(sum / buf.length);
    }

    function updateMouth(s) {
      const open  = s.mouthOpen;
      const curve = s.cur.mouthCurve;
      const cY    = 163 - curve * 0.55;
      const uPeakY = 156 - open * 2 - Math.max(0, curve) * 0.25;
      const lBotY  = 172 + open * 20 - Math.min(0, curve) * 0.3;

      E.mouthInner?.setAttribute("d",
        `M 73 ${cY} Q 100 ${cY + open * 12} 127 ${cY} Q 100 ${lBotY - 2} 73 ${cY} Z`
      );
      if (E.mouthTeeth) {
        E.mouthTeeth.setAttribute("ry", open > 0.08 ? String(Math.min(7, open * 9)) : "0");
        E.mouthTeeth.setAttribute("cy", String(cY + 4));
      }
      E.mouthUpper?.setAttribute("d",
        `M 73 ${cY} Q 87 ${uPeakY} 100 ${uPeakY - 2} Q 113 ${uPeakY} 127 ${cY} Q 100 ${cY + 2} 73 ${cY} Z`
      );
      E.mouthLower?.setAttribute("d",
        `M 73 ${cY} Q 100 ${lBotY} 127 ${cY} Q 100 ${lBotY - 5} 73 ${cY} Z`
      );
      E.mouthLine?.setAttribute("d", `M 73 ${cY} Q 100 ${cY + open * 5} 127 ${cY}`);
      const co = s.cur.cheek;
      E.cheekL?.setAttribute("opacity", String(co));
      E.cheekR?.setAttribute("opacity", String(co));
    }

    function updateBrows(s) {
      const e = s.cur;
      const lBaseY  = 82 + e.lBrowY;
      const lInnerY = lBaseY + e.lBrowAngle * 0.3;
      const lPeakY  = lBaseY - 6;
      const lOuterY = lBaseY - e.lBrowAngle * 0.15;
      const rBaseY  = 82 + e.rBrowY;
      const rInnerY = rBaseY + e.rBrowAngle * 0.15;
      const rPeakY  = rBaseY - 6;
      const rOuterY = rBaseY - e.rBrowAngle * 0.3;
      E.browL?.setAttribute("d", `M 50 ${lInnerY} Q 70 ${lPeakY} 90 ${lOuterY}`);
      E.browR?.setAttribute("d", `M 110 ${rOuterY} Q 130 ${rPeakY} 150 ${rInnerY}`);
    }

    function updateEyelids(s) {
      const h = Math.min(1, s.blinkVal + s.cur.squint * 0.6) * 26;
      E.lidL?.setAttribute("height", String(h));
      E.lidR?.setAttribute("height", String(h));
    }

    function tick() {
      const s   = S.current;
      const now = Date.now();
      const LT  = 0.1; // expression lerp speed

      // Lerp expression params
      for (const k of Object.keys(s.tgt)) {
        s.cur[k] = lerp(s.cur[k], s.tgt[k], LT);
      }

      // Lip sync
      const rms    = getRMS();
      s.targetOpen = Math.min(1, rms * 7);
      s.mouthOpen  = lerp(s.mouthOpen, s.targetOpen, 0.38);

      // Blink timing
      if (!s.isBlinking && now >= s.nextBlink) {
        s.isBlinking = true;
        s.blinkStart = now;
      }
      if (s.isBlinking) {
        const t = (now - s.blinkStart) / 145;
        s.blinkVal = t < 0.5 ? t * 2 : 2 - t * 2;
        if (t >= 1) {
          s.isBlinking = false;
          s.blinkVal   = 0;
          s.nextBlink  = now + 2800 + Math.random() * 3200;
        }
      }

      updateMouth(s);
      updateBrows(s);
      updateEyelids(s);

      rafRef.current = requestAnimationFrame(tick);
    }

    tick();
    return () => cancelAnimationFrame(rafRef.current);
  }, []);

  // ── SVG markup ────────────────────────────────────────────────────────────
  return (
    <svg
      ref={svgRef}
      viewBox="0 0 200 280"
      xmlns="http://www.w3.org/2000/svg"
      className="w-full h-full drop-shadow-2xl"
    >
      <defs>
        {/* Skin gradient */}
        <radialGradient id="skinGrad" cx="42%" cy="36%" r="68%">
          <stop offset="0%"   stopColor={C.skinLight} />
          <stop offset="55%"  stopColor={C.skinBase}  />
          <stop offset="100%" stopColor={C.skinDark}  />
        </radialGradient>
        {/* Iris gradients */}
        <radialGradient id="irisGL" cx="35%" cy="32%" r="68%">
          <stop offset="0%"   stopColor={C.irisMid} />
          <stop offset="100%" stopColor={C.iris}    />
        </radialGradient>
        <radialGradient id="irisGR" cx="35%" cy="32%" r="68%">
          <stop offset="0%"   stopColor={C.irisMid} />
          <stop offset="100%" stopColor={C.iris}    />
        </radialGradient>
        {/* Cloth gradient */}
        <linearGradient id="shirtGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%"   stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#E8EDF2" />
        </linearGradient>
        {/* Eye clip paths */}
        <clipPath id="eyeClipL">
          <ellipse cx="72" cy="108" rx="18" ry="13" />
        </clipPath>
        <clipPath id="eyeClipR">
          <ellipse cx="128" cy="108" rx="18" ry="13" />
        </clipPath>
        {/* Head clip */}
        <clipPath id="headClip">
          <ellipse cx="100" cy="127" rx="74" ry="90" />
        </clipPath>
        {/* Drop shadow */}
        <filter id="headShadow">
          <feDropShadow dx="0" dy="5" stdDeviation="8" floodColor="#00000066" />
        </filter>
        {/* Soft glow when speaking */}
        <filter id="speakGlow">
          <feGaussianBlur stdDeviation="4" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      {/* ── NECK ─────────────────────────────────────────────────────────── */}
      <path d="M 83 212 Q 82 238 80 255 L 120 255 Q 118 238 117 212 Z"
            fill={C.skinBase} />

      {/* ── SHIRT + COLLAR ───────────────────────────────────────────────── */}
      <path d="M 10 280 L 12 242 Q 45 222 80 218 L 100 248 L 120 218 Q 155 222 188 242 L 190 280 Z"
            fill="url(#shirtGrad)" />
      {/* Collar left */}
      <path d="M 80 218 L 100 235 L 100 248" fill="none" stroke="#D0D5DB" strokeWidth="1.5" />
      {/* Collar right */}
      <path d="M 120 218 L 100 235 L 100 248" fill="none" stroke="#D0D5DB" strokeWidth="1.5" />
      {/* Collar shadow */}
      <path d="M 80 218 Q 65 224 55 230" fill="none" stroke="#B0B8C4" strokeWidth="1.5" opacity="0.6" />
      <path d="M 120 218 Q 135 224 145 230" fill="none" stroke="#B0B8C4" strokeWidth="1.5" opacity="0.6" />
      {/* Tie knot */}
      <path d="M 94 224 L 100 232 L 106 224 L 103 218 L 97 218 Z" fill={C.tie} />
      <path d="M 94 224 L 97 218 L 100 222 L 103 218 L 106 224 L 100 232 Z"
            fill={C.tieStripe} opacity="0.4" />
      {/* Tie blade */}
      <path d="M 96 232 L 100 280 L 104 232 L 100 240 Z" fill={C.tie} />

      {/* ── HEAD BASE ────────────────────────────────────────────────────── */}
      <ellipse cx="100" cy="127" rx="74" ry="90"
               fill="url(#skinGrad)" filter="url(#headShadow)" />

      {/* ── HAIR ─────────────────────────────────────────────────────────── */}
      {/* Top scalp */}
      <path clipPath="url(#headClip)"
            d="M 26 115 Q 26 38 100 35 Q 174 38 174 115 Q 168 88 158 73 Q 140 52 118 46 Q 108 43 100 43 Q 92 43 82 46 Q 60 52 42 73 Q 32 88 26 115 Z"
            fill={C.hair} />
      {/* Hair highlight */}
      <path clipPath="url(#headClip)"
            d="M 68 47 Q 84 41 100 40 Q 116 41 132 47 Q 116 43 100 43 Q 84 43 68 47 Z"
            fill={C.hairHigh} opacity="0.55" />
      {/* Sideburns */}
      <path d="M 29 116 Q 27 138 29 158 Q 31 145 31 128 Z" fill={C.hair} />
      <path d="M 171 116 Q 173 138 171 158 Q 169 145 169 128 Z" fill={C.hair} />

      {/* ── EARS ─────────────────────────────────────────────────────────── */}
      <ellipse cx="26" cy="138" rx="8" ry="12" fill={C.skinBase} />
      <ellipse cx="26" cy="138" rx="5" ry="8"  fill={C.skinDark}  opacity="0.35" />
      <path d="M 23 130 Q 20 138 23 146" fill="none" stroke={C.skinShadow} strokeWidth="1" opacity="0.4" />
      <ellipse cx="174" cy="138" rx="8" ry="12" fill={C.skinBase} />
      <ellipse cx="174" cy="138" rx="5" ry="8"  fill={C.skinDark}  opacity="0.35" />
      <path d="M 177 130 Q 180 138 177 146" fill="none" stroke={C.skinShadow} strokeWidth="1" opacity="0.4" />

      {/* ── EYE SOCKETS (depth shadow) ────────────────────────────────────── */}
      <ellipse cx="72" cy="110" rx="23" ry="16" fill={C.skinDark} opacity="0.22" />
      <ellipse cx="128" cy="110" rx="23" ry="16" fill={C.skinDark} opacity="0.22" />

      {/* ── LEFT EYE ─────────────────────────────────────────────────────── */}
      <g clipPath="url(#eyeClipL)">
        <ellipse cx="72" cy="108" rx="18" ry="13" fill={C.white} />
        <circle  cx="72" cy="108" r="9"   fill="url(#irisGL)" />
        <circle  cx="72" cy="108" r="5.5" fill={C.pupil} />
        <circle  cx="75" cy="105" r="2.5" fill="rgba(255,255,255,0.88)" />
        <circle  cx="68" cy="110" r="1"   fill="rgba(255,255,255,0.4)" />
        {/* Eyelid curtain — animated via JS */}
        <rect id="lid-curtain-l" x="54" y="95" width="36" height="0" fill={C.skinBase} />
      </g>
      {/* Lower lid highlight */}
      <path d="M 54 108 Q 72 120 90 108" fill="none" stroke={C.skinLight} strokeWidth="1" opacity="0.4" />
      {/* Lash line (top) */}
      <path d="M 54 108 Q 72 94 90 108" fill="none" stroke={C.hair} strokeWidth="2.5" strokeLinecap="round" />
      {/* Inner corner */}
      <circle cx="55" cy="108" r="2" fill="#CF9090" opacity="0.5" />

      {/* ── RIGHT EYE ────────────────────────────────────────────────────── */}
      <g clipPath="url(#eyeClipR)">
        <ellipse cx="128" cy="108" rx="18" ry="13" fill={C.white} />
        <circle  cx="128" cy="108" r="9"   fill="url(#irisGR)" />
        <circle  cx="128" cy="108" r="5.5" fill={C.pupil} />
        <circle  cx="131" cy="105" r="2.5" fill="rgba(255,255,255,0.88)" />
        <circle  cx="124" cy="110" r="1"   fill="rgba(255,255,255,0.4)" />
        <rect id="lid-curtain-r" x="110" y="95" width="36" height="0" fill={C.skinBase} />
      </g>
      <path d="M 110 108 Q 128 120 146 108" fill="none" stroke={C.skinLight} strokeWidth="1" opacity="0.4" />
      <path d="M 110 108 Q 128 94 146 108" fill="none" stroke={C.hair} strokeWidth="2.5" strokeLinecap="round" />
      <circle cx="145" cy="108" r="2" fill="#CF9090" opacity="0.5" />

      {/* ── EYEBROWS (animated) ───────────────────────────────────────────── */}
      <path id="brow-l" d="M 50 82 Q 70 76 90 82"
            fill="none" stroke={C.brow} strokeWidth="4.5" strokeLinecap="round" />
      <path id="brow-r" d="M 110 82 Q 130 76 150 82"
            fill="none" stroke={C.brow} strokeWidth="4.5" strokeLinecap="round" />

      {/* ── NOSE ──────────────────────────────────────────────────────────── */}
      <path d="M 93 118 Q 90 135 92 147" fill="none" stroke={C.skinDark} strokeWidth="1.3" opacity="0.3" />
      <path d="M 107 118 Q 110 135 108 147" fill="none" stroke={C.skinDark} strokeWidth="1.3" opacity="0.3" />
      <ellipse cx="100" cy="147" rx="9" ry="6"  fill={C.skinBase}  opacity="0.55" />
      <ellipse cx="92"  cy="150" rx="4.5" ry="3" fill={C.skinDark}  opacity="0.42" />
      <ellipse cx="108" cy="150" rx="4.5" ry="3" fill={C.skinDark}  opacity="0.42" />

      {/* ── MOUTH (all paths animated) ───────────────────────────────────── */}
      {/* Inner dark mouth bg */}
      <path id="mouth-inner" d="M 73 163 Q 100 163 127 163 Z" fill="#2A0800" />
      {/* Teeth */}
      <ellipse id="mouth-teeth" cx="100" cy="163" rx="18" ry="0" fill={C.teeth} />
      {/* Lower lip */}
      <path id="mouth-lower" d="M 73 163 Q 100 172 127 163 Q 100 168 73 163 Z" fill={C.lipBot} />
      {/* Upper lip */}
      <path id="mouth-upper"
            d="M 73 163 Q 87 156 100 154 Q 113 156 127 163 Q 100 165 73 163 Z"
            fill={C.lipTop} />
      {/* Philtrum */}
      <path d="M 96 153 Q 100 158 104 153" fill="none" stroke={C.skinDark} strokeWidth="0.9" opacity="0.35" />
      {/* Lip line */}
      <path id="mouth-line" d="M 73 163 Q 100 163 127 163"
            fill="none" stroke={C.lipLine} strokeWidth="0.9" opacity="0.7" />

      {/* ── CHEEKS ───────────────────────────────────────────────────────── */}
      <ellipse id="cheek-l" cx="57" cy="137" rx="19" ry="12"
               fill="#E8806A" opacity="0" />
      <ellipse id="cheek-r" cx="143" cy="137" rx="19" ry="12"
               fill="#E8806A" opacity="0" />

      {/* ── CHIN SHADOW ──────────────────────────────────────────────────── */}
      <ellipse cx="100" cy="212" rx="52" ry="10" fill={C.skinShadow} opacity="0.18" />
    </svg>
  );
});

export default AvatarFace;
