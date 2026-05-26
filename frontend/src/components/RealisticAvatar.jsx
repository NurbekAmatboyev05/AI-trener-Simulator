/**
 * RealisticAvatar — 3D talking head
 * Tuzatishlar: jag' to'g'ri pivot, ko'z yumish sliding, yagona bosh, to'g'ri proporsiyalar
 */
import { forwardRef, useImperativeHandle, useRef, useEffect } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import * as THREE from "three";

// ── Proporsiyalar (insonning yuz o'lchovlariga mos) ───────────────────────────
// Kordinata: bosh markazi (0,0,0), y=-0.5 (iyak), y=+0.5 (tepa)
const P = {
  // Yuz
  eyeY:      0.16,
  eyeX:      0.195,
  eyeZ:      0.44,
  browY:     0.30,
  noseY:     0.01,
  noseZ:     0.49,
  // Og'iz
  jawPivotY: -0.10,   // iyak bukish nuqtasi (quloq darajasi)
  upperLipY: -0.20,
  upperLipZ:  0.455,
  lowerLipDY:-0.06,   // jag' guruhiga nisbatan
  // Quloq, bo'yin
  earX:       0.56,
  earY:       0.04,
};

// ── Materiallar ───────────────────────────────────────────────────────────────
const M = {
  skin:  { color:"#c8906a", roughness:0.82, metalness:0,   clearcoat:0.18 },
  skinD: { color:"#a06840", roughness:0.88, metalness:0 },
  hair:  { color:"#130500", roughness:0.95, metalness:0 },
  lip:   { color:"#9e4c3c", roughness:0.55, metalness:0 },
  white: { color:"#f0eee4", roughness:0.35, metalness:0 },
  iris:  { color:"#3a1e06", roughness:0.15, metalness:0.05 },
  pupil: { color:"#060200", roughness:0.10, metalness:0.2 },
  teeth: { color:"#f0eedf", roughness:0.55, metalness:0 },
  brow:  { color:"#100400", roughness:0.9,  metalness:0 },
};

// ── Chastota band o'rtachasi (lip sync uchun) ─────────────────────────────────
function bandAvg(buf, fLo, fHi, sr) {
  const n = buf.length, lo = Math.floor(fLo/sr*2*n), hi = Math.ceil(fHi/sr*2*n);
  let s = 0, c = 0;
  for (let i = Math.max(lo,0); i <= Math.min(hi, n-1); i++) { s += buf[i]; c++; }
  return c ? s/c/255 : 0;
}

// ── Ko'z ─────────────────────────────────────────────────────────────────────
function Eye({ x, uLidRef, lLidRef }) {
  const ez = P.eyeZ;
  return (
    <group position={[x, P.eyeY, ez]}>
      {/* Ko'z oqi */}
      <mesh scale={[0.112, 0.092, 0.09]}>
        <sphereGeometry args={[1, 24, 18]} />
        <meshPhysicalMaterial {...M.white} />
      </mesh>
      {/* Rangdor qobiq (iris) */}
      <mesh position={[0, 0, 0.082]} scale={[0.058, 0.058, 0.014]}>
        <circleGeometry args={[1, 32]} />
        <meshStandardMaterial {...M.iris} />
      </mesh>
      {/* Ko'z qorachig'i */}
      <mesh position={[0, 0, 0.089]} scale={[0.026, 0.026, 0.008]}>
        <circleGeometry args={[1, 20]} />
        <meshStandardMaterial {...M.pupil} />
      </mesh>
      {/* Yorug'lik bliki */}
      <mesh position={[0.016, 0.016, 0.091]} scale={[0.01, 0.01, 0.004]}>
        <circleGeometry args={[1, 8]} />
        <meshStandardMaterial color="#ffffff" emissive="#ffffff" emissiveIntensity={1} />
      </mesh>
      {/* Yuqori qovoq — SILJITISH bilan yopiladi (scale emas) */}
      <mesh ref={uLidRef} position={[0, 0.054, 0.091]} scale={[0.118, 0.042, 0.016]}>
        <boxGeometry args={[1, 1, 1]} />
        <meshPhysicalMaterial color="#b07550" roughness={0.78} clearcoat={0.1} />
      </mesh>
      {/* Kirpik chizig'i */}
      <mesh position={[0, 0.062, 0.093]} scale={[0.122, 0.01, 0.008]}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial {...M.hair} />
      </mesh>
      {/* Pastki qovoq (statik) */}
      <mesh ref={lLidRef} position={[0, -0.048, 0.091]} scale={[0.112, 0.018, 0.012]}>
        <boxGeometry args={[1, 1, 1]} />
        <meshPhysicalMaterial {...M.skin} />
      </mesh>
    </group>
  );
}

// ── Asosiy yuz guruhi ─────────────────────────────────────────────────────────
function Face({ shared }) {
  const jawRef   = useRef();   // pivot guruh — tepasidan aylanadi
  const uLidL    = useRef(), uLidR = useRef();   // yuqori qovoqlar
  const lLidL    = useRef(), lLidR = useRef();   // pastki qovoqlar
  const browL    = useRef(), browR = useRef();
  const lLip     = useRef();   // pastki lab (jag' ichida)
  const uLip     = useRef();   // yuqori lab

  const fftBuf   = useRef(null);
  const S        = useRef({
    jaw: 0, uLip: 0,
    browLY: 0, browRY: 0,
    blink: 0, blinkTimer: 2.5 + Math.random() * 2,
    blinking: false, blinkT: 0,
  });

  const EMO = {
    happy:    { jaw: 0.06, browLY:  0.032, browRY:  0.032 },
    angry:    { jaw: 0.02, browLY: -0.040, browRY: -0.040 },
    thinking: { jaw: 0.00, browLY:  0.010, browRY:  0.010 },
    listening:{ jaw: 0.00, browLY:  0.020, browRY:  0.020 },
  };

  useFrame((_, dt) => {
    const s   = S.current;
    const sp  = 10 * dt;
    const an  = shared.current.analyser;
    const emo = EMO[shared.current.emotion] ?? EMO.thinking;

    // ── Lip sync ──────────────────────────────────────────────────────────────
    let tJaw = emo.jaw, tULip = 0;
    if (an) {
      if (!fftBuf.current || fftBuf.current.length !== an.frequencyBinCount)
        fftBuf.current = new Uint8Array(an.frequencyBinCount);
      an.getByteFrequencyData(fftBuf.current);
      const sr   = shared.current.sampleRate ?? 44100;
      const bass = bandAvg(fftBuf.current,  80,  300, sr);
      const mid  = bandAvg(fftBuf.current, 300, 2000, sr);
      const hi   = bandAvg(fftBuf.current,2000, 7000, sr);
      tJaw  = (bass * 0.55 + mid * 0.3 + hi * 0.15) * 0.9;
      tULip = mid * 0.12;
    }
    s.jaw  = THREE.MathUtils.lerp(s.jaw,  tJaw,  sp);
    s.uLip = THREE.MathUtils.lerp(s.uLip, tULip, sp);

    // Jag' — PIVOT tepasida aylanadi → iyak pastga tushadi, ajralib ketmaydi
    if (jawRef.current) jawRef.current.rotation.x = s.jaw * 0.42;

    // Yuqori lab biroz ko'tariladi (tovush paytida)
    if (uLip.current) uLip.current.position.y = P.upperLipY + s.uLip * 0.018;

    // ── Ko'z yumish (SILJITISH orqali, scale emas) ────────────────────────────
    s.blinkTimer -= dt;
    if (s.blinkTimer <= 0 && !s.blinking) {
      s.blinking = true; s.blinkT = 0;
      s.blinkTimer = 2.4 + Math.random() * 3;
    }
    if (s.blinking) {
      s.blinkT += dt * 13;
      // sin(0→π) gives 0→1→0 arc for natural blink
      const b = Math.sin(Math.min(s.blinkT, Math.PI));
      // Yuqori qovoq PASTGA siljiydi (yopilish)
      const openY  =  0.054;
      const closeY = -0.002;   // ko'z markaziga tushadi → yopiladi
      const lidY   = THREE.MathUtils.lerp(openY, closeY, b);
      if (uLidL.current) uLidL.current.position.y = lidY;
      if (uLidR.current) uLidR.current.position.y = lidY;
      // Pastki qovoq biroz ko'tariladi
      const lOpenY  = -0.048;
      const lCloseY = -0.030;
      const lLidY   = THREE.MathUtils.lerp(lOpenY, lCloseY, b * 0.4);
      if (lLidL.current) lLidL.current.position.y = lLidY;
      if (lLidR.current) lLidR.current.position.y = lLidY;
      if (s.blinkT >= Math.PI) s.blinking = false;
    }

    // ── Qoshlar ───────────────────────────────────────────────────────────────
    s.browLY = THREE.MathUtils.lerp(s.browLY, emo.browLY, dt * 3);
    s.browRY = THREE.MathUtils.lerp(s.browRY, emo.browRY, dt * 3);
    if (browL.current) browL.current.position.y = P.browY + s.browLY;
    if (browR.current) browR.current.position.y = P.browY + s.browRY;
  });

  return (
    <group>
      {/* ── Bo'yin ── */}
      <mesh position={[0, -0.68, 0]}>
        <cylinderGeometry args={[0.135, 0.165, 0.42, 22]} />
        <meshPhysicalMaterial {...M.skin} />
      </mesh>

      {/* ── Bosh (yagona ellipsoid — seam yo'q) ── */}
      <mesh scale={[0.76, 0.96, 0.84]}>
        <sphereGeometry args={[0.62, 48, 36]} />
        <meshPhysicalMaterial {...M.skin} />
      </mesh>

      {/* ── Yonoq suyagi (chiqiq) ── */}
      <mesh position={[-0.28, 0.04, 0.42]} scale={[0.15, 0.11, 0.07]}>
        <sphereGeometry args={[1, 14, 10]} />
        <meshPhysicalMaterial {...M.skin} />
      </mesh>
      <mesh position={[ 0.28, 0.04, 0.42]} scale={[0.15, 0.11, 0.07]}>
        <sphereGeometry args={[1, 14, 10]} />
        <meshPhysicalMaterial {...M.skin} />
      </mesh>

      {/* ── Burun ── */}
      {/* Burun ko'prigi */}
      <mesh position={[0, 0.12, 0.468]} scale={[0.042, 0.12, 0.04]}>
        <sphereGeometry args={[1, 12, 8]} />
        <meshPhysicalMaterial {...M.skin} />
      </mesh>
      {/* Burun uchi */}
      <mesh position={[0, P.noseY, P.noseZ]} scale={[0.1, 0.082, 0.095]}>
        <sphereGeometry args={[1, 16, 12]} />
        <meshPhysicalMaterial {...M.skin} />
      </mesh>
      {/* Burun qanoti chap */}
      <mesh position={[-0.072, P.noseY-0.014, P.noseZ-0.012]} scale={[0.055, 0.042, 0.058]}>
        <sphereGeometry args={[1, 10, 8]} />
        <meshPhysicalMaterial {...M.skinD} />
      </mesh>
      {/* Burun qanoti o'ng */}
      <mesh position={[ 0.072, P.noseY-0.014, P.noseZ-0.012]} scale={[0.055, 0.042, 0.058]}>
        <sphereGeometry args={[1, 10, 8]} />
        <meshPhysicalMaterial {...M.skinD} />
      </mesh>

      {/* ── Yuqori lab (jag'ga bog'liq emas) ── */}
      <mesh ref={uLip} position={[0, P.upperLipY, P.upperLipZ]} scale={[0.32, 0.052, 0.082]}>
        <sphereGeometry args={[1, 20, 12]} />
        <meshPhysicalMaterial {...M.lip} />
      </mesh>
      {/* Cupid's bow (o'rta chuqurchasi) */}
      <mesh position={[0, P.upperLipY+0.026, P.upperLipZ+0.006]} scale={[0.06, 0.022, 0.032]}>
        <sphereGeometry args={[1, 8, 6]} />
        <meshPhysicalMaterial {...M.skinD} />
      </mesh>
      {/* Yuqori tish */}
      <mesh position={[0, P.upperLipY-0.018, P.upperLipZ-0.032]} scale={[0.2, 0.03, 0.05]}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial {...M.teeth} />
      </mesh>

      {/* ── Jag' PIVOT (to'g'ri aylanish nuqtasi) ──
          Pivot y = jawPivotY, jag' shu nuqtadan aylanadi.
          Jag' ichidagi elementlar pivot-dan pastda → pastga tushadi ── */}
      <group ref={jawRef} position={[0, P.jawPivotY, 0]}>
        {/* Jag' tanasi (pivotga nisbatan pastda) */}
        <mesh position={[0, -0.22, 0.04]} scale={[0.72, 0.38, 0.72]}>
          <sphereGeometry args={[0.58, 30, 18, 0, Math.PI*2, 0, Math.PI/2]} />
          <meshPhysicalMaterial {...M.skin} />
        </mesh>
        {/* Iyak */}
        <mesh position={[0, -0.32, 0.3]} scale={[0.22, 0.12, 0.18]}>
          <sphereGeometry args={[1, 14, 10]} />
          <meshPhysicalMaterial {...M.skin} />
        </mesh>
        {/* Pastki lab */}
        <mesh ref={lLip} position={[0, P.lowerLipDY, 0.36]} scale={[0.28, 0.055, 0.075]}>
          <sphereGeometry args={[1, 20, 12]} />
          <meshPhysicalMaterial {...M.lip} />
        </mesh>
        {/* Pastki tish */}
        <mesh position={[0, P.lowerLipDY+0.042, 0.33]} scale={[0.18, 0.028, 0.046]}>
          <boxGeometry args={[1, 1, 1]} />
          <meshStandardMaterial {...M.teeth} />
        </mesh>
      </group>

      {/* ── Ko'zlar ── */}
      <Eye x={-P.eyeX} uLidRef={uLidL} lLidRef={lLidL} />
      <Eye x={ P.eyeX} uLidRef={uLidR} lLidRef={lLidR} />

      {/* ── Qoshlar ── */}
      <mesh ref={browL}
        position={[-P.eyeX, P.browY, 0.456]}
        rotation={[0.05, 0, -0.15]}
        scale={[0.14, 0.02, 0.016]}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial {...M.brow} />
      </mesh>
      <mesh ref={browR}
        position={[ P.eyeX, P.browY, 0.456]}
        rotation={[0.05, 0,  0.15]}
        scale={[0.14, 0.02, 0.016]}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial {...M.brow} />
      </mesh>

      {/* ── Quloqlar ── */}
      <mesh position={[-P.earX, P.earY,  0]} scale={[0.062, 0.12, 0.08]}>
        <sphereGeometry args={[1, 14, 10]} />
        <meshPhysicalMaterial {...M.skin} />
      </mesh>
      <mesh position={[ P.earX, P.earY, 0]} scale={[0.062, 0.12, 0.08]}>
        <sphereGeometry args={[1, 14, 10]} />
        <meshPhysicalMaterial {...M.skin} />
      </mesh>

      {/* ── Soch ──
          Bosh tepasini to'liq qoplaydi, chakkalarni ham qoplaydi ── */}
      {/* Asosiy soch qopqog'i */}
      <mesh position={[0, 0.21, -0.03]} scale={[0.78, 0.68, 0.86]}>
        <sphereGeometry args={[0.63, 36, 20, 0, Math.PI*2, 0, Math.PI*0.62]} />
        <meshStandardMaterial {...M.hair} side={THREE.FrontSide} />
      </mesh>
      {/* Chap chakka */}
      <mesh position={[-0.50, -0.04, -0.1]} scale={[0.13, 0.50, 0.26]}>
        <sphereGeometry args={[1, 14, 10]} />
        <meshStandardMaterial {...M.hair} />
      </mesh>
      {/* O'ng chakka */}
      <mesh position={[ 0.50, -0.04, -0.1]} scale={[0.13, 0.50, 0.26]}>
        <sphereGeometry args={[1, 14, 10]} />
        <meshStandardMaterial {...M.hair} />
      </mesh>
      {/* Peshona chizig'i (soch va teri birikish joyi) */}
      <mesh position={[0, 0.41, 0.31]} scale={[0.72, 0.08, 0.14]}>
        <sphereGeometry args={[1, 14, 8]} />
        <meshStandardMaterial {...M.hair} />
      </mesh>
    </group>
  );
}

// ── 3 nuqtali yoritish ────────────────────────────────────────────────────────
function Lights() {
  return (
    <>
      <ambientLight intensity={0.5} color="#ffe8d2" />
      {/* Asosiy chiroq — yuqori chapdan, issiq */}
      <directionalLight position={[2, 3, 4]}   intensity={1.3} color="#fff6ec" />
      {/* To'ldiruvchi — o'ngdan, salqin */}
      <directionalLight position={[-3, 0.5, 2]} intensity={0.42} color="#bbd0ff" />
      {/* Rim light — orqadan, ko'kimtir (soch va yelka chizig'i) */}
      <directionalLight position={[0, -0.5, -4]} intensity={0.32} color="#1828a0" />
      {/* Pastdan qaytma — issiq (iyak soyasini yumshatadi) */}
      <directionalLight position={[0, -4, 2]}   intensity={0.18} color="#ffcc80" />
    </>
  );
}

// ── Export ────────────────────────────────────────────────────────────────────
const RealisticAvatar = forwardRef(function RealisticAvatar(
  { emotion = "thinking" }, ref
) {
  const shared = useRef({ analyser: null, emotion });
  useEffect(() => { shared.current.emotion = emotion; }, [emotion]);

  useImperativeHandle(ref, () => ({
    setAnalyser: (an) => {
      shared.current.analyser    = an;
      shared.current.sampleRate  = an ? (an.context?.sampleRate ?? 44100) : 44100;
    },
    setEmotion: (e) => { shared.current.emotion = e; },
  }));

  return (
    <Canvas
      camera={{ position: [0, 0.02, 1.8], fov: 40 }}
      style={{ width: "100%", height: "100%" }}
      gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.1 }}
    >
      <Lights />
      <Face shared={shared} />
    </Canvas>
  );
});

export default RealisticAvatar;
