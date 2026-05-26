import React, { useState, useEffect, useRef } from 'react';

const VoiceSimulator = () => {
  const [simulationState, setSimulationState] = useState('IDLE'); // IDLE, CONNECTING, LISTENING, PROCESSING, SPEAKING
  const [sessionTime, setSessionTime] = useState(0);
  const [score, setScore] = useState(85);
  const [logs, setLogs] = useState([{ id: 1, text: "Tizim tayyor. Simulyatsiyani boshlash uchun tugmani bosing." }]);
  const [isMobile, setIsMobile] = useState(false);
  
  const timerRef = useRef(null);
  const animationRef = useRef(null);
  const [waveHeights, setWaveHeights] = useState(Array(15).fill(8));
  
  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 768);
    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  useEffect(() => {
    if (simulationState !== 'IDLE') {
      timerRef.current = setInterval(() => {
        setSessionTime(prev => prev + 1);
      }, 1000);
    } else {
      clearInterval(timerRef.current);
    }
    return () => clearInterval(timerRef.current);
  }, [simulationState]);

  // Audio waveform animation mock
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
    setLogs(prev => [{ id: Date.now(), text }, ...prev.slice(0, 4)]); // Keep last 5 logs for clean UI
  };

  const handleToggleCall = async () => {
    if (simulationState === 'IDLE') {
      setSimulationState('CONNECTING');
      addLog("Mikrofonga ruxsat so'ralmoqda...");
      
      try {
        // Production-ready mock for getUserMedia
        await navigator.mediaDevices.getUserMedia({ audio: true });
        addLog("Mikrofon ulandi. Mijoz bilan bog'lanilmoqda...");
        
        setTimeout(() => {
          setSimulationState('SPEAKING');
          addLog("AI javobi: Assalomu alaykum. Avtokredit bo'yicha ma'lumot kerak edi.");
        }, 1500);
      } catch (err) {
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
        addLog("AI javobi: Tushunarli, buning uchun qanday hujjatlar talab etiladi?");
      }, 2000);
    }
  };

  const formatTime = (seconds) => {
    const m = Math.floor(seconds / 60).toString().padStart(2, '0');
    const s = (seconds % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  // Dynamic UI configuration based on state
  const getButtonConfig = () => {
    switch (simulationState) {
      case 'IDLE':
        return { 
          bg: 'bg-blue-600 hover:bg-blue-700', 
          shadow: 'shadow-blue-500/50', 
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
          shadow: 'shadow-amber-500/50 animate-pulse', 
          text: 'Jarayonda',
          icon: (
            <svg className="w-8 h-8 text-white animate-spin" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
            </svg>
          )
        };
      case 'LISTENING':
        return {
          bg: 'bg-red-500 hover:bg-red-600', 
          shadow: 'shadow-red-500/50 animate-pulse', 
          text: 'Jo\'natish',
          icon: (
            <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
            </svg>
          )
        };
      case 'SPEAKING':
        return {
          bg: 'bg-teal-500 hover:bg-teal-600', 
          shadow: 'shadow-teal-500/50', 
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

  return (
    <div className="flex flex-col w-full h-[100dvh] overflow-hidden bg-slate-50 font-sans">
      
      {/* Top Bar */}
      <header className="flex justify-between items-center px-4 py-3 bg-slate-900 text-white shadow-md z-10 shrink-0">
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 rounded-full bg-blue-600 flex items-center justify-center font-bold text-sm tracking-wider">
            INT
          </div>
          <div className="flex flex-col">
            <span className="text-sm font-semibold leading-tight">Stajyor 9912</span>
            <span className="text-xs text-slate-400 font-medium tracking-wide">Faol Muloqot</span>
          </div>
        </div>
        <div className="flex flex-col items-end">
          <span className="text-lg font-mono font-bold text-blue-400 tracking-wider">
            {formatTime(sessionTime)}
          </span>
          <span className="text-xs font-bold bg-white/10 px-2 py-0.5 rounded-md mt-1 text-teal-300">
            Score: {score}/100
          </span>
        </div>
      </header>

      {/* Main Center Area */}
      <main className="flex-1 flex flex-col items-center justify-center p-4 relative w-full h-full">
        {/* Dynamic Background Gradient */}
        <div className={`absolute inset-0 z-0 transition-colors duration-700 pointer-events-none 
          ${simulationState === 'LISTENING' ? 'bg-red-50/30' : 
            simulationState === 'SPEAKING' ? 'bg-teal-50/30' : 'bg-slate-50'}`}>
        </div>
        
        <div className="z-10 flex flex-col items-center w-full max-w-md h-full justify-between py-6">
          
          {/* Status Badge */}
          <div className={`px-5 py-1.5 rounded-full text-xs font-bold tracking-wider uppercase shadow-sm transition-all duration-300
            ${simulationState === 'IDLE' ? 'bg-slate-200 text-slate-500' : 
              simulationState === 'LISTENING' ? 'bg-red-100 text-red-600 border border-red-200' : 
              simulationState === 'SPEAKING' ? 'bg-teal-100 text-teal-700 border border-teal-200' : 
              'bg-amber-100 text-amber-600'}`}>
            {simulationState === 'IDLE' ? 'TIZIM KUTMOQDA' : 
             simulationState === 'CONNECTING' ? 'ULANMOQDA...' : 
             simulationState === 'LISTENING' ? 'MIKROFON YONIQ' : 
             simulationState === 'PROCESSING' ? 'TAHLIL QILINMOQDA...' : 'MIJOZ GAPIRMOQDA'}
          </div>

          {/* Animated Audio Waveform */}
          <div className="flex items-center justify-center space-x-1.5 h-32 my-auto">
            {waveHeights.map((height, i) => (
              <div 
                key={i}
                className={`w-2.5 rounded-full transition-all duration-100 ease-out
                  ${simulationState === 'LISTENING' ? 'bg-red-400' : 
                    simulationState === 'SPEAKING' ? 'bg-teal-400' : 'bg-slate-300 h-2'}`}
                style={{ height: isVoiceActive ? `${height}px` : '8px' }}
              ></div>
            ))}
          </div>

          {/* Live Feedback Box (Logs) */}
          <div className="w-full bg-white/80 backdrop-blur-md border border-slate-200 rounded-2xl shadow-sm p-4 h-48 flex flex-col">
            <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3 border-b border-slate-100 pb-2">
              Tizim Jurnali
            </h3>
            <div className="flex-1 overflow-y-auto space-y-3 flex flex-col-reverse">
              {logs.map((log, index) => (
                <div key={log.id} className={`text-sm leading-relaxed border-l-2 pl-3 animate-fade-in
                  ${index === 0 ? 'text-slate-800 font-medium border-blue-500' : 'text-slate-500 border-slate-300'}`}>
                  {log.text}
                </div>
              ))}
            </div>
          </div>
        </div>
      </main>

      {/* Call Controls Section */}
      <footer className="shrink-0 pt-4 pb-8 bg-white border-t border-slate-200 flex flex-col items-center justify-center z-10 shadow-[0_-4px_15px_-3px_rgba(0,0,0,0.05)]">
        <button
          onClick={handleToggleCall}
          disabled={simulationState === 'CONNECTING' || simulationState === 'PROCESSING'}
          className={`w-20 h-20 rounded-full flex items-center justify-center shadow-xl transform transition-all duration-200 active:scale-90 disabled:opacity-50 disabled:cursor-not-allowed
            ${btnConfig.bg} ${btnConfig.shadow}
            ${simulationState === 'LISTENING' ? 'ring-4 ring-red-500/30' : ''}`}
        >
          {btnConfig.icon}
        </button>
        <span className="mt-4 text-[11px] font-bold text-slate-500 uppercase tracking-widest">
          {btnConfig.text}
        </span>
      </footer>
    </div>
  );
};

export default VoiceSimulator;
