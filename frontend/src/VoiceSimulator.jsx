import React, { useState, useEffect, useRef } from 'react';

const VoiceSimulator = () => {
  const [simulationState, setSimulationState] = useState('IDLE');
  const [sessionTime, setSessionTime] = useState(0);
  const [score, setScore] = useState(85);
  const [logs, setLogs] = useState([{ id: 1, text: "Tizim tayyor. Simulyatsiyani boshlash uchun tugmani bosing." }]);

  const timerRef = useRef(null);
  const animationRef = useRef(null);
  const mediaStreamRef = useRef(null);
  const [waveHeights, setWaveHeights] = useState(Array(15).fill(8));

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      clearInterval(timerRef.current);
      clearInterval(animationRef.current);
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach(t => t.stop());
      }
    };
  }, []);

  useEffect(() => {
    if (simulationState !== 'IDLE') {
      timerRef.current = setInterval(() => setSessionTime(prev => prev + 1), 1000);
    } else {
      clearInterval(timerRef.current);
      setSessionTime(0);
    }
    return () => clearInterval(timerRef.current);
  }, [simulationState]);

  useEffect(() => {
    if (simulationState === 'SPEAKING' || simulationState === 'LISTENING') {
      animationRef.current = setInterval(() => {
        setWaveHeights(Array.from({ length: 15 }, () => Math.max(10, Math.random() * 80 + 10)));
      }, 150);
    } else {
      clearInterval(animationRef.current);
      setWaveHeights(Array(15).fill(8));
    }
    return () => clearInterval(animationRef.current);
  }, [simulationState]);

  const addLog = (text) => {
    setLogs(prev => [{ id: Date.now(), text }, ...prev.slice(0, 4)]);
  };

  const handleToggleCall = async () => {
    if (simulationState === 'IDLE') {
      setSimulationState('CONNECTING');
      addLog("Mikrofonga ruxsat so'ralmoqda...");
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        mediaStreamRef.current = stream;
        addLog("Mikrofon ulandi. Mijoz bilan bog'lanilmoqda...");
        setTimeout(() => {
          setSimulationState('SPEAKING');
          addLog("AI: Assalomu alaykum. Avtokredit bo'yicha ma'lumot kerak edi.");
        }, 1500);
      } catch {
        addLog("Xatolik: Mikrofonga ruxsat berilmadi.");
        setSimulationState('IDLE');
      }
    } else if (simulationState === 'SPEAKING') {
      setSimulationState('LISTENING');
      addLog("Sizni eshitmoqdaman... (Javob bering)");
    } else if (simulationState === 'LISTENING') {
      setSimulationState('PROCESSING');
      addLog("AI javobni tayyorlamoqda...");
      setTimeout(() => {
        setSimulationState('SPEAKING');
        setScore(prev => Math.min(100, prev + 2));
        addLog("AI: Qanday hujjatlar talab etiladi?");
      }, 2000);
    }
  };

  const handleEndCall = () => {
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach(t => t.stop());
      mediaStreamRef.current = null;
    }
    setSimulationState('IDLE');
    setLogs([{ id: Date.now(), text: "Suhbat yakunlandi. Qaytadan boshlash uchun tugmani bosing." }]);
  };

  const formatTime = (seconds) => {
    const m = Math.floor(seconds / 60).toString().padStart(2, '0');
    const s = (seconds % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  const getButtonConfig = () => {
    switch (simulationState) {
      case 'IDLE':
        return {
          bg: 'bg-blue-600 hover:bg-blue-700',
          shadow: 'shadow-lg shadow-blue-500/40',
          text: 'Boshlash',
          icon: (
            <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
            </svg>
          )
        };
      case 'CONNECTING':
      case 'PROCESSING':
        return {
          bg: 'bg-amber-500',
          shadow: 'shadow-lg shadow-amber-500/40',
          text: 'Jarayonda...',
          icon: (
            <svg className="w-8 h-8 text-white animate-spin" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
            </svg>
          )
        };
      case 'LISTENING':
        return {
          bg: 'bg-red-500 hover:bg-red-600',
          shadow: 'shadow-lg shadow-red-500/40',
          text: "Jo'natish",
          icon: (
            <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
            </svg>
          )
        };
      case 'SPEAKING':
        return {
          bg: 'bg-teal-500 hover:bg-teal-600',
          shadow: 'shadow-lg shadow-teal-500/40',
          text: 'Javob Berish',
          icon: (
            <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
            </svg>
          )
        };
      default:
        return { bg: 'bg-slate-600', shadow: '', text: '', icon: null };
    }
  };

  const btnConfig = getButtonConfig();
  const isVoiceActive = simulationState === 'SPEAKING' || simulationState === 'LISTENING';
  const isActive = simulationState !== 'IDLE';

  return (
    <div className="flex flex-col w-full h-full overflow-hidden bg-slate-50 font-sans">

      {/* Info Bar */}
      <div className="shrink-0 flex justify-between items-center px-4 py-2.5 bg-slate-900 text-white border-b border-slate-700">
        <div className="flex items-center space-x-3">
          <div className="w-8 h-8 rounded-full bg-blue-600 flex items-center justify-center font-bold text-xs">INT</div>
          <div className="flex flex-col">
            <span className="text-sm font-semibold leading-tight">Stajyor 9912</span>
            <span className="text-xs text-slate-400">Ovozli Simulyatsiya</span>
          </div>
        </div>
        <div className="flex items-center space-x-4">
          <span className="text-lg font-mono font-bold text-blue-400">{formatTime(sessionTime)}</span>
          <span className="text-xs font-bold bg-teal-900/50 border border-teal-700 px-2 py-1 rounded-md text-teal-300">
            Score: {score}/100
          </span>
        </div>
      </div>

      {/* Main Area */}
      <main className="flex-1 flex flex-col items-center justify-center p-4 relative overflow-hidden">
        <div className={`absolute inset-0 transition-colors duration-700 pointer-events-none 
          ${simulationState === 'LISTENING' ? 'bg-red-50' :
            simulationState === 'SPEAKING' ? 'bg-teal-50' : 'bg-slate-50'}`} />

        <div className="z-10 flex flex-col items-center w-full max-w-md gap-6">

          {/* Status Badge */}
          <div className={`px-5 py-1.5 rounded-full text-xs font-bold tracking-wider uppercase shadow-sm transition-all duration-300
            ${simulationState === 'IDLE' ? 'bg-slate-200 text-slate-500' :
              simulationState === 'LISTENING' ? 'bg-red-100 text-red-600 border border-red-200' :
              simulationState === 'SPEAKING' ? 'bg-teal-100 text-teal-700 border border-teal-200' :
              'bg-amber-100 text-amber-600'}`}>
            {simulationState === 'IDLE' ? 'TIZIM KUTMOQDA' :
              simulationState === 'CONNECTING' ? 'ULANMOQDA...' :
              simulationState === 'LISTENING' ? '🎙 MIKROFON YONIQ' :
              simulationState === 'PROCESSING' ? '⏳ TAHLIL QILINMOQDA...' : '🔊 MIJOZ GAPIRMOQDA'}
          </div>

          {/* Waveform */}
          <div className="flex items-center justify-center space-x-1.5 h-28 w-full">
            {waveHeights.map((height, i) => (
              <div
                key={i}
                className={`w-2.5 rounded-full transition-all duration-100 ease-out
                  ${simulationState === 'LISTENING' ? 'bg-red-400' :
                    simulationState === 'SPEAKING' ? 'bg-teal-400' : 'bg-slate-300'}`}
                style={{ height: isVoiceActive ? `${height}px` : '8px' }}
              />
            ))}
          </div>

          {/* Live Log Box */}
          <div className="w-full bg-white border border-slate-200 rounded-2xl shadow-sm p-4 h-44 flex flex-col">
            <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2 pb-2 border-b border-slate-100">
              Tizim Jurnali
            </h3>
            <div className="flex-1 overflow-y-auto space-y-2 flex flex-col-reverse">
              {logs.map((log, index) => (
                <div
                  key={log.id}
                  className={`text-sm leading-relaxed border-l-2 pl-3
                    ${index === 0 ? 'text-slate-800 font-medium border-blue-500' : 'text-slate-400 border-slate-200'}`}
                >
                  {log.text}
                </div>
              ))}
            </div>
          </div>
        </div>
      </main>

      {/* Controls Footer */}
      <footer className="shrink-0 pt-4 pb-6 bg-white border-t border-slate-200 flex flex-col items-center gap-3 shadow-[0_-4px_15px_-3px_rgba(0,0,0,0.05)]">
        <button
          onClick={handleToggleCall}
          disabled={simulationState === 'CONNECTING' || simulationState === 'PROCESSING'}
          className={`w-20 h-20 rounded-full flex items-center justify-center transform transition-all duration-200 active:scale-90 disabled:opacity-50 disabled:cursor-not-allowed
            ${btnConfig.bg} ${btnConfig.shadow}
            ${simulationState === 'LISTENING' ? 'ring-4 ring-red-500/30' : ''}`}
        >
          {btnConfig.icon}
        </button>
        <span className="text-[11px] font-bold text-slate-400 uppercase tracking-widest">{btnConfig.text}</span>

        {/* End Call button shown only when active */}
        {isActive && (
          <button
            onClick={handleEndCall}
            className="flex items-center space-x-1 text-xs text-red-400 hover:text-red-600 font-medium transition-colors"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
            <span>Suhbatni yakunlash</span>
          </button>
        )}
      </footer>
    </div>
  );
};

export default VoiceSimulator;
