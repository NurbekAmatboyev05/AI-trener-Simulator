import React, { useState, useRef, useEffect } from 'react';

const Simulator = () => {
  const [status, setStatus] = useState('IDLE');
  const [scenario, setScenario] = useState('happy_client');
  const [logs, setLogs] = useState([]);
  const [videoUrl, setVideoUrl] = useState(null);
  
  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);
  const webcamVideoRef = useRef(null);
  const avatarVideoRef = useRef(null);

  const addLog = (msg) => {
    setLogs((prev) => [...prev, `[${new Date().toLocaleTimeString('uz-UZ')}] ${msg}`]);
  };

  useEffect(() => {
    navigator.mediaDevices.getUserMedia({ video: true, audio: true })
      .then((stream) => {
        if (webcamVideoRef.current) {
          webcamVideoRef.current.srcObject = stream;
        }
        mediaRecorderRef.current = new MediaRecorder(stream);
        
        mediaRecorderRef.current.ondataavailable = (e) => {
          if (e.data.size > 0) audioChunksRef.current.push(e.data);
        };

        mediaRecorderRef.current.onstop = async () => {
          setStatus('PROCESSING');
          addLog("Ovoz yozish to'xtatildi. Qayta ishlanmoqda...");
          
          const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
          audioChunksRef.current = [];
          
          const formData = new FormData();
          formData.append('audio', audioBlob, 'record.webm');
          formData.append('scenario_type', scenario);

          try {
            const response = await fetch('http://localhost:8000/generate-client-response/', {
              method: 'POST',
              body: formData,
            });
            
            if (!response.ok) throw new Error("Server xatosi");
            
            const blob = await response.blob();
            setVideoUrl(URL.createObjectURL(blob));
            setStatus('SPEAKING');
            addLog("Video tayyor. Ko'rsatilmoqda...");
          } catch (error) {
            addLog(`Xatolik: ${error.message}`);
            setStatus('IDLE');
          }
        };
        
        addLog("Kamera va mikrofon faollashtirildi.");
      })
      .catch((err) => addLog(`Kamera ruxsat xatosi: ${err.message}`));
  }, [scenario]);

  const startRecording = () => {
    audioChunksRef.current = [];
    mediaRecorderRef.current.start();
    setStatus('RECORDING');
    addLog("Ovoz yozish boshlandi...");
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current?.state === 'recording') {
      mediaRecorderRef.current.stop();
    }
  };

  return (
    <div className="min-h-screen bg-slate-900 text-white font-sans p-6 flex flex-col lg:flex-row gap-6">
      <div className="flex-1 flex flex-col gap-6">
        <div className="relative flex-1 bg-slate-800 rounded-2xl overflow-hidden shadow-2xl border border-slate-700 min-h-[400px]">
          <div className="absolute top-4 left-4 bg-blue-900/90 text-blue-100 px-4 py-1.5 rounded-full text-sm font-semibold tracking-wide backdrop-blur-md z-10 border border-blue-700/50 shadow-lg">
            AI Mijoz Simulyatsiyasi
          </div>
          {videoUrl ? (
            <video 
              ref={avatarVideoRef}
              src={videoUrl} 
              className="w-full h-full object-cover" 
              autoPlay 
              onEnded={() => setStatus('IDLE')}
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center text-slate-400 gap-4">
              {status === 'PROCESSING' ? (
                <>
                  <div className="w-12 h-12 border-4 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
                  <p className="font-medium animate-pulse">Video sintez qilinmoqda...</p>
                </>
              ) : (
                <p className="font-medium">Javob kutilmoqda...</p>
              )}
            </div>
          )}
        </div>

        <div className="bg-slate-800 p-6 rounded-2xl shadow-xl border border-slate-700 flex flex-col gap-4">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
            <h2 className="text-xl font-bold text-slate-100">Boshqaruv Paneli</h2>
            <select 
              className="bg-slate-700 border border-slate-600 rounded-lg px-4 py-2.5 text-white outline-none focus:ring-2 focus:ring-blue-500 font-medium cursor-pointer"
              value={scenario}
              onChange={(e) => setScenario(e.target.value)}
              disabled={status !== 'IDLE'}
            >
              <option value="happy_client">Xursand Mijoz Ssenariysi</option>
              <option value="angry_client">Jahldor Mijoz Ssenariysi</option>
            </select>
          </div>
          
          <div className="flex gap-4 mt-2">
            {status !== 'RECORDING' ? (
              <button 
                onClick={startRecording}
                disabled={status !== 'IDLE'}
                className="flex-1 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 disabled:cursor-not-allowed text-white py-3.5 rounded-xl font-bold transition-all flex items-center justify-center gap-2 shadow-lg shadow-blue-900/20"
              >
                <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M7 4a3 3 0 016 0v4a3 3 0 11-6 0V4zm4 10.93A7.001 7.001 0 0017 8a1 1 0 10-2 0A5 5 0 015 8a1 1 0 00-2 0 7.001 7.001 0 006 6.93V17H6a1 1 0 100 2h8a1 1 0 100-2h-3v-2.07z" clipRule="evenodd"></path></svg>
                Ovoz Yozishni Boshlash
              </button>
            ) : (
              <button 
                onClick={stopRecording}
                className="flex-1 bg-rose-600 hover:bg-rose-500 text-white py-3.5 rounded-xl font-bold transition-all flex items-center justify-center gap-2 shadow-lg shadow-rose-900/20 animate-pulse"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 10a1 1 0 011-1h4a1 1 0 011 1v4a1 1 0 01-1 1h-4a1 1 0 01-1-1v-4z"></path></svg>
                Yozishni To'xtatish
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="w-full lg:w-96 flex flex-col gap-6">
        <div className="relative h-72 bg-slate-800 rounded-2xl overflow-hidden shadow-xl border border-slate-700">
          <div className="absolute top-4 right-4 flex items-center gap-2 bg-emerald-500/20 text-emerald-400 px-3 py-1.5 rounded-lg text-xs font-bold z-10 backdrop-blur-md border border-emerald-500/30">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-ping absolute"></span>
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 relative"></span>
            Yuz Kuzatuvi Faol
          </div>
          <video 
            ref={webcamVideoRef}
            className="w-full h-full object-cover transform -scale-x-100" 
            autoPlay 
            muted 
          />
        </div>

        <div className="flex-1 bg-slate-800 p-5 rounded-2xl shadow-xl border border-slate-700 flex flex-col h-64 lg:h-auto overflow-hidden">
          <h3 className="text-xs font-bold text-slate-400 mb-4 uppercase tracking-widest flex items-center gap-2">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"></path></svg>
            Tizim Jurnali
          </h3>
          <div className="flex-1 overflow-y-auto font-mono text-[13px] text-slate-300 space-y-3 pr-2 scrollbar-thin scrollbar-thumb-slate-600 scrollbar-track-transparent">
            {logs.map((log, i) => (
              <div key={i} className="border-l-2 border-blue-500 pl-3 py-0.5 opacity-90 break-words">{log}</div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Simulator;
