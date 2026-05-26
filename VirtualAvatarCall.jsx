import React, { useState, useEffect, useRef } from 'react';

const VirtualAvatarCall = () => {
  const [aiState, setAiState] = useState('CUSTOMER_NEUTRAL'); // CUSTOMER_NEUTRAL, CUSTOMER_HAPPY, CUSTOMER_ANGRY, CUSTOMER_THINKING
  const [isAiSpeaking, setIsAiSpeaking] = useState(false);
  const [userEmotion, setUserEmotion] = useState('Professional Smile ✓');
  const videoRef = useRef(null);

  // Mock connecting to Intern's Webcam
  useEffect(() => {
    const startWebcam = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: true });
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      } catch (err) {
        console.error("Camera access denied or unavailable", err);
      }
    };
    startWebcam();
    
    return () => {
      if (videoRef.current && videoRef.current.srcObject) {
        const tracks = videoRef.current.srcObject.getTracks();
        tracks.forEach(track => track.stop());
      }
    };
  }, []);

  // Mock incoming backend events for AI State
  useEffect(() => {
    const states = ['CUSTOMER_NEUTRAL', 'CUSTOMER_THINKING', 'CUSTOMER_HAPPY', 'CUSTOMER_ANGRY'];
    let currentIndex = 0;
    
    const interval = setInterval(() => {
      currentIndex = (currentIndex + 1) % states.length;
      setAiState(states[currentIndex]);
      
      // Simulate speaking during certain states
      setIsAiSpeaking(states[currentIndex] === 'CUSTOMER_HAPPY' || states[currentIndex] === 'CUSTOMER_ANGRY');
    }, 4000);

    return () => clearInterval(interval);
  }, []);

  // SVG configurations based on Dynamic AI State
  const getFaceConfig = () => {
    switch(aiState) {
      case 'CUSTOMER_HAPPY':
        return {
          eyebrowL: "M 45 60 Q 60 40 75 60",
          eyebrowR: "M 125 60 Q 140 40 155 60",
          eyeL: "M 50 85 Q 60 75 70 85", // squinting happy eyes
          eyeR: "M 130 85 Q 140 75 150 85",
          mouth: "M 80 130 Q 100 160 120 130",
          color: "bg-teal-100 border-teal-300"
        };
      case 'CUSTOMER_ANGRY':
        return {
          eyebrowL: "M 45 55 L 75 70",
          eyebrowR: "M 125 70 L 155 55",
          eyeL: "cx='60' cy='85' r='8'",
          eyeR: "cx='140' cy='85' r='8'",
          mouth: "M 80 145 Q 100 130 120 145",
          color: "bg-red-100 border-red-300"
        };
      case 'CUSTOMER_THINKING':
        return {
          eyebrowL: "M 45 60 Q 60 45 75 60",
          eyebrowR: "M 125 70 L 155 70", // Asymmetric eyebrows
          eyeL: "cx='60' cy='80' r='8'",
          eyeR: "cx='140' cy='85' r='8'",
          mouth: "M 90 140 L 120 140",
          color: "bg-indigo-100 border-indigo-300"
        };
      case 'CUSTOMER_NEUTRAL':
      default:
        return {
          eyebrowL: "M 45 60 Q 60 55 75 60",
          eyebrowR: "M 125 60 Q 140 55 155 60",
          eyeL: "cx='60' cy='85' r='8'",
          eyeR: "cx='140' cy='85' r='8'",
          mouth: "M 85 140 Q 100 145 115 140",
          color: "bg-slate-100 border-slate-300"
        };
    }
  };

  const face = getFaceConfig();

  return (
    <div className="flex flex-col md:flex-row w-full h-[100dvh] bg-slate-900 overflow-hidden font-sans">
      
      {/* Inline Styles for Lipsync Animation */}
      <style>
        {`
          @keyframes lipsync {
            0%, 100% { transform: scaleY(1); }
            50% { transform: scaleY(1.8) translateY(3px); }
          }
          .animate-lipsync {
            animation: lipsync 0.25s infinite;
            transform-origin: 50% 70%;
          }
        `}
      </style>

      {/* LEFT/TOP SIDE: Virtual AI Client */}
      <div className="flex-1 flex flex-col items-center justify-center p-6 relative border-b md:border-b-0 md:border-r border-slate-700 bg-slate-800">
        
        {/* Status Header */}
        <div className="absolute top-6 left-6 flex items-center space-x-3 bg-slate-900/80 px-4 py-2 rounded-full backdrop-blur-md border border-slate-700 shadow-lg">
          <div className={`w-3 h-3 rounded-full ${isAiSpeaking ? 'bg-teal-400 animate-pulse' : 'bg-slate-500'}`}></div>
          <span className="text-white font-semibold tracking-wider text-xs uppercase">Virtual Mijoz (Rustam aka)</span>
        </div>

        {/* Dynamic SVG Avatar Container */}
        <div className={`w-64 h-64 md:w-80 md:h-80 rounded-[3rem] shadow-2xl flex items-center justify-center transition-colors duration-700 border-4 ${face.color} relative overflow-hidden`}>
          <svg viewBox="0 0 200 200" className="w-full h-full drop-shadow-md">
            
            {/* Eyebrows */}
            <path d={face.eyebrowL} fill="none" stroke="#334155" strokeWidth="8" strokeLinecap="round" className="transition-all duration-500" />
            <path d={face.eyebrowR} fill="none" stroke="#334155" strokeWidth="8" strokeLinecap="round" className="transition-all duration-500" />
            
            {/* Eyes */}
            {aiState === 'CUSTOMER_HAPPY' ? (
              <>
                <path d={face.eyeL} fill="none" stroke="#334155" strokeWidth="7" strokeLinecap="round" className="transition-all duration-500" />
                <path d={face.eyeR} fill="none" stroke="#334155" strokeWidth="7" strokeLinecap="round" className="transition-all duration-500" />
              </>
            ) : (
              <>
                <circle cx="60" cy={aiState === 'CUSTOMER_THINKING' ? "80" : "85"} r="8" fill="#334155" className="transition-all duration-500" />
                <circle cx="140" cy="85" r="8" fill="#334155" className="transition-all duration-500" />
              </>
            )}

            {/* Mouth */}
            <path 
              d={face.mouth} 
              fill={isAiSpeaking ? "#ef4444" : "none"} 
              stroke="#334155" 
              strokeWidth="7" 
              strokeLinecap="round"
              className={`transition-all duration-300 ${isAiSpeaking ? 'animate-lipsync' : ''}`}
            />
          </svg>
        </div>

        {/* Backend State Indicator */}
        <div className="mt-10 bg-slate-900 px-6 py-2 rounded-full border border-slate-700 shadow-inner">
          <span className="text-slate-400 font-mono text-xs tracking-widest">STATE: {aiState}</span>
        </div>
      </div>

      {/* RIGHT/BOTTOM SIDE: Live User WebCam Feed */}
      <div className="flex-1 flex flex-col items-center justify-center p-6 relative bg-slate-950">
        
        {/* Status Header */}
        <div className="absolute top-6 left-6 flex items-center space-x-3 bg-slate-900/80 px-4 py-2 rounded-full backdrop-blur-md border border-slate-700 shadow-lg z-20">
          <div className="w-3 h-3 rounded-full bg-red-500 animate-pulse shadow-[0_0_8px_#ef4444]"></div>
          <span className="text-white font-semibold tracking-wider text-xs uppercase">Stajyor Kamerasi (DeepFace)</span>
        </div>

        <div className="relative w-full max-w-xl aspect-video bg-slate-800 rounded-3xl overflow-hidden border border-slate-700 shadow-2xl">
          
          {/* Live Video Feed */}
          <video 
            ref={videoRef} 
            autoPlay 
            playsInline 
            muted 
            className="w-full h-full object-cover transform -scale-x-100"
          ></video>

          {/* AI Emotion Detection Bounding Box Overlay */}
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none p-10">
            <div className="w-full h-full max-h-72 max-w-sm border-2 border-dashed border-teal-400/80 rounded-xl relative transition-all duration-500 bg-teal-400/5">
              
              {/* Corner Accents */}
              <div className="absolute top-0 left-0 w-6 h-6 border-t-4 border-l-4 border-teal-400 -mt-[2px] -ml-[2px] rounded-tl-lg"></div>
              <div className="absolute top-0 right-0 w-6 h-6 border-t-4 border-r-4 border-teal-400 -mt-[2px] -mr-[2px] rounded-tr-lg"></div>
              <div className="absolute bottom-0 left-0 w-6 h-6 border-b-4 border-l-4 border-teal-400 -mb-[2px] -ml-[2px] rounded-bl-lg"></div>
              <div className="absolute bottom-0 right-0 w-6 h-6 border-b-4 border-r-4 border-teal-400 -mb-[2px] -mr-[2px] rounded-br-lg"></div>

              {/* Status Label */}
              <div className="absolute -bottom-5 left-1/2 transform -translate-x-1/2 bg-teal-500/95 backdrop-blur-sm text-white px-5 py-2 rounded-full font-bold text-xs tracking-wide shadow-[0_4px_12px_rgba(20,184,166,0.4)] whitespace-nowrap">
                {userEmotion}
              </div>
            </div>
          </div>
        </div>

        {/* Live Metrics Overlay (Bottom) */}
        <div className="absolute bottom-6 w-full px-8 flex justify-between items-center z-10 pointer-events-none">
            <div className="bg-slate-900/90 backdrop-blur px-4 py-2 rounded-xl text-slate-300 font-mono text-xs border border-slate-700 shadow-lg">
              Confidence: 94.2%
            </div>
            <div className="bg-slate-900/90 backdrop-blur px-4 py-2 rounded-xl text-teal-400 font-mono text-xs border border-teal-900/50 flex items-center space-x-2 shadow-lg">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
              <span>Etiquette Passed</span>
            </div>
        </div>
      </div>

    </div>
  );
};

export default VirtualAvatarCall;
