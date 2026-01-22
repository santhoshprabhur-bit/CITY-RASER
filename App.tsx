
import React, { useState, useEffect, useCallback } from 'react';
import GameCanvas from './components/GameCanvas';
import { GameState, PlayerCarType } from './types';
import { getAICommentary } from './services/geminiService';
import { Trophy, Play, Zap, CarFront, Gauge, Pause, ChevronLeft, ChevronRight, Cpu, CheckCircle } from 'lucide-react';

const App: React.FC = () => {
  const [gameState, setGameState] = useState<GameState>(GameState.START);
  const [selectedCar, setSelectedCar] = useState<PlayerCarType>(PlayerCarType.SPEEDSTER);
  const [score, setScore] = useState(0);
  const [overtakes, setOvertakes] = useState(0);
  const [highScore, setHighScore] = useState(0);
  const [playerSpeed, setPlayerSpeed] = useState(0);
  const [steeringRotation, setSteeringRotation] = useState(0);
  const [aiComment, setAiComment] = useState("SYSTEM READY. WAITING FOR PILOT.");
  const [isTyping, setIsTyping] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem('neon_velocity_highscore');
    if (saved) setHighScore(parseInt(saved));

    const handleKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape' || e.code === 'KeyP') {
        togglePause();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [gameState]);

  const togglePause = useCallback(() => {
    setGameState(prev => {
      if (prev === GameState.PLAYING) {
        setAiComment("SYSTEM PAUSED. CALCULATING ODDS.");
        return GameState.PAUSED;
      }
      if (prev === GameState.PAUSED) {
        setAiComment("RESUMING DRIVE. FOCUS, PILOT.");
        return GameState.PLAYING;
      }
      return prev;
    });
  }, []);

  const typeWriter = useCallback((text: string) => {
    setIsTyping(true);
    setAiComment("");
    let i = 0;
    const interval = setInterval(() => {
      setAiComment(prev => prev + text.charAt(i));
      i++;
      if (i >= text.length) {
        clearInterval(interval);
        setIsTyping(false);
      }
    }, 25);
  }, []);

  const handleGameOver = useCallback(async (finalScore: number) => {
    setGameState(GameState.GAMEOVER);
    setAiComment("FATAL IMPACT. ENGINE CRITICAL.");
    const comment = await getAICommentary(finalScore, `totaled their realistic 3D car after overtaking ${overtakes} vehicles in a high-speed wreck`);
    typeWriter(comment);
  }, [overtakes, typeWriter]);

  const handleWin = useCallback(async (finalScore: number, finalOvertakes: number) => {
    setGameState(GameState.WIN);
    setAiComment("GOAL ACHIEVED. SUPERIOR PERFORMANCE.");
    const comment = await getAICommentary(finalScore, `successfully navigated the realistic highway, overtaking all ${finalOvertakes} vehicles and setting a master drive record`);
    typeWriter(comment);
    
    if (finalScore > highScore) {
      setHighScore(finalScore);
      localStorage.setItem('neon_velocity_highscore', finalScore.toString());
    }
  }, [highScore, typeWriter]);

  const startGame = useCallback(() => {
    setGameState(GameState.PLAYING);
    setScore(0);
    setOvertakes(0);
    setPlayerSpeed(0);
    setAiComment("IGNITION. HIGHWAY ACCESSED.");
  }, []);

  const goToHome = useCallback(() => {
    setGameState(GameState.START);
    setAiComment("SYSTEM RESET. STANDBY.");
  }, []);

  const handleVelocityChange = useCallback((vel: number) => {
    setSteeringRotation(vel);
  }, []);

  const setNavKey = useCallback((key: string, pressed: boolean) => {
    const event = new KeyboardEvent(pressed ? 'keydown' : 'keyup', { code: key });
    window.dispatchEvent(event);
  }, []);

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-6 relative z-10 select-none overflow-y-auto">
      
      <div className="flex flex-col items-center gap-6 w-full max-w-[1200px]">
        
        <div className="text-center space-y-1 mb-2">
          <div className="flex items-center justify-center gap-2 mb-[-5px]">
            <div className="h-[1px] w-16 bg-gradient-to-r from-transparent to-orange-500"></div>
            <span className="text-[10px] font-orbitron tracking-[0.8em] text-yellow-500 uppercase">Urban Pursuit v3</span>
            <div className="h-[1px] w-16 bg-gradient-to-l from-transparent to-yellow-500"></div>
          </div>
          <h1 className="text-6xl md:text-8xl font-orbitron font-black text-white italic tracking-tighter drop-shadow-[0_0_30px_rgba(255,255,255,0.2)]">
            CITY<span className="text-transparent bg-clip-text bg-gradient-to-b from-orange-400 to-red-600 drop-shadow-[0_0_30px_rgba(255,165,0,0.5)]">RASER</span>
          </h1>
        </div>

        <div className="flex flex-col lg:flex-row gap-8 items-stretch w-full justify-center">
          
          <div className="hidden lg:flex flex-col gap-4 w-64 justify-center">
            <div className="glass-panel p-6 rounded-[2rem] border-l-4 border-l-orange-500 space-y-2 transform hover:scale-105 transition-transform">
              <div className="flex items-center justify-between text-orange-400 text-[10px] font-bold uppercase tracking-widest">
                <span>Velocity</span>
                <Gauge size={16} />
              </div>
              <div className="text-4xl font-orbitron font-bold text-white tracking-tighter tabular-nums">
                {playerSpeed}<span className="text-xs text-orange-500/50 ml-1">MPH</span>
              </div>
            </div>

            <div className="glass-panel p-6 rounded-[2rem] border-l-4 border-l-red-500 space-y-2 transform hover:scale-105 transition-transform">
              <div className="flex items-center justify-between text-red-400 text-[10px] font-bold uppercase tracking-widest">
                <span>Traffics</span>
                <CarFront size={16} />
              </div>
              <div className="text-4xl font-orbitron font-bold text-white tracking-tighter tabular-nums">
                {overtakes.toString().padStart(2, '0')}
              </div>
            </div>

            <div className="glass-panel p-6 rounded-[2rem] border-l-4 border-l-white/10 space-y-2 transform hover:scale-105 transition-transform">
              <div className="flex items-center justify-between text-white/30 text-[10px] font-bold uppercase tracking-widest">
                <span>Record</span>
                <Trophy size={16} />
              </div>
              <div className="text-4xl font-orbitron font-bold text-white tracking-tighter tabular-nums">
                {highScore}
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-4 relative">
            <GameCanvas 
              gameState={gameState} 
              selectedCar={selectedCar}
              onGameOver={handleGameOver} 
              onWin={handleWin}
              onScoreUpdate={setScore}
              onOvertake={setOvertakes}
              onSpeedUpdate={setPlayerSpeed}
              onVelocityChange={handleVelocityChange}
            />

            {gameState === GameState.PLAYING && (
              <button 
                onClick={togglePause}
                className="absolute top-6 right-6 p-3 glass-panel rounded-full border-orange-500/40 text-orange-400 hover:scale-110 active:scale-95 transition-all z-30"
              >
                <Pause size={20} />
              </button>
            )}

            {gameState === GameState.START && (
              <div className="absolute inset-0 bg-black/95 backdrop-blur-3xl flex flex-col items-center justify-center p-8 text-center animate-in fade-in duration-700 rounded-[2.5rem] border border-white/10 z-50">
                <div className="mb-6 space-y-1">
                  <h2 className="text-3xl font-orbitron font-black text-white tracking-[0.2em] uppercase">Select Vehicle</h2>
                  <p className="text-orange-400/80 text-[10px] tracking-[0.4em] uppercase italic">Hyper-Real Simulation Engaged</p>
                </div>
                
                <div className="grid grid-cols-3 gap-4 w-full mb-8 max-w-[440px]">
                  {(Object.keys(PlayerCarType) as Array<keyof typeof PlayerCarType>).map((carKey) => (
                    <button
                      key={carKey}
                      onClick={() => setSelectedCar(PlayerCarType[carKey])}
                      className={`group p-4 rounded-2xl border-2 transition-all flex flex-col items-center gap-2 ${
                        selectedCar === PlayerCarType[carKey] 
                        ? 'border-orange-500 bg-orange-500/20 shadow-[0_0_20px_rgba(255,165,0,0.4)] scale-105' 
                        : 'border-white/5 bg-white/5 hover:border-white/20'
                      }`}
                    >
                      <div className={`w-2 h-2 rounded-full ${selectedCar === PlayerCarType[carKey] ? 'bg-orange-400 shadow-[0_0_8px_orange]' : 'bg-white/10'}`}></div>
                      <span className="text-[10px] font-orbitron font-black tracking-widest text-white">{carKey}</span>
                    </button>
                  ))}
                </div>

                <button 
                  onClick={startGame}
                  className="w-full max-w-[380px] relative group bg-orange-600 hover:bg-orange-400 text-white font-orbitron font-black py-6 rounded-[1.5rem] transition-all hover:scale-[1.03] shadow-[0_0_50px_rgba(255,165,0,0.5)] border-2 border-orange-300/40 overflow-hidden"
                >
                  <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/40 to-transparent translate-x-[-100%] group-hover:translate-x-[100%] transition-transform duration-1000"></div>
                  <div className="flex items-center justify-center gap-4">
                    <Play size={24} className="fill-white" />
                    <span className="text-2xl tracking-[0.2em]">IGNITE</span>
                  </div>
                </button>
              </div>
            )}

            {gameState === GameState.PAUSED && (
              <div className="absolute inset-0 bg-black/60 backdrop-blur-xl flex flex-col items-center justify-center p-8 text-center animate-in fade-in duration-300 rounded-[2.5rem] z-40 border border-white/5">
                <h2 className="text-5xl font-orbitron font-black text-white mb-10 tracking-[0.2em] italic">PAUSED</h2>
                <div className="flex flex-col gap-4 w-full max-w-[300px]">
                  <button 
                    onClick={togglePause} 
                    className="w-full bg-orange-500 text-white font-orbitron font-black py-5 rounded-2xl hover:scale-[1.05] hover:bg-orange-400 transition-all text-xl shadow-[0_0_40px_rgba(255,165,0,0.4)]"
                  >
                    RESUME DRIVE
                  </button>
                  <button 
                    onClick={goToHome} 
                    className="w-full bg-transparent text-white/70 font-orbitron font-bold py-4 rounded-2xl border-2 border-white/10 hover:border-white/30 hover:text-white transition-all text-sm"
                  >
                    ABORT TO MENU
                  </button>
                </div>
              </div>
            )}

            {gameState === GameState.WIN && (
              <div className="absolute inset-0 bg-green-950/90 backdrop-blur-3xl flex flex-col items-center justify-center p-8 text-center animate-in zoom-in duration-500 rounded-[2.5rem] border-2 border-green-500/50 z-50">
                <div className="bg-white/10 p-6 rounded-full mb-8 border-2 border-green-400 shadow-[0_0_40px_rgba(0,255,0,0.6)]">
                  <CheckCircle size={48} className="text-green-400" />
                </div>
                <h2 className="text-5xl font-orbitron font-black text-white mb-8 italic tracking-tighter">FINISH</h2>
                <div className="flex flex-col gap-4 w-full max-w-[300px]">
                  <button onClick={startGame} className="w-full bg-white text-black font-orbitron font-black py-4 rounded-2xl hover:scale-[1.05] text-xl shadow-xl">DRIVE AGAIN</button>
                  <button onClick={goToHome} className="w-full bg-transparent text-white font-orbitron font-bold py-4 rounded-2xl border-2 border-white/20 hover:border-white transition-all text-sm">BACK TO MENU</button>
                </div>
              </div>
            )}

            {gameState === GameState.GAMEOVER && (
              <div className="absolute inset-0 bg-red-950/95 backdrop-blur-3xl flex flex-col items-center justify-center p-8 text-center animate-in zoom-in duration-500 rounded-[2.5rem] border-2 border-red-500/50 z-50">
                <h2 className="text-6xl font-orbitron font-black text-red-500 mb-8 italic tracking-tighter drop-shadow-[0_0_30px_rgba(239,68,68,0.5)]">TOTALED</h2>
                <div className="flex flex-col gap-4 w-full max-w-[300px]">
                  <button onClick={startGame} className="w-full bg-red-600 text-white font-orbitron font-black py-4 rounded-2xl hover:bg-red-500 hover:scale-[1.05] text-xl shadow-xl">RESTART ENGINE</button>
                  <button onClick={goToHome} className="w-full bg-transparent text-white/60 font-orbitron font-bold py-4 rounded-2xl border-2 border-white/10 hover:border-white/40 hover:text-white transition-all text-sm">MAIN MENU</button>
                </div>
              </div>
            )}
          </div>

          <div className="w-full lg:w-80 flex flex-col gap-4 justify-start">
             <div className="glass-panel p-6 rounded-[2rem] border-t-4 border-t-orange-500 flex flex-col min-h-[140px] relative overflow-hidden group shadow-orange-900/10">
                <div className="flex items-center gap-3 text-orange-500 text-[10px] font-black uppercase tracking-[0.4em] mb-4">
                  <Cpu size={18} />
                  <span>Radio Feed</span>
                </div>
                <div className="text-lg font-bold text-orange-100 leading-tight italic font-orbitron">
                  "{aiComment}"
                  {isTyping && <span className="inline-block w-2 h-6 bg-orange-500 ml-2 animate-pulse shadow-[0_0_10px_orange]"></span>}
                </div>
             </div>

             {(gameState === GameState.PLAYING || gameState === GameState.PAUSED) && (
                <div className="flex flex-col gap-4">
                  <div className="glass-panel p-4 rounded-[2.5rem] flex items-center justify-center relative bg-black/60 shadow-xl h-36">
                    <div className="absolute inset-0 bg-[radial-gradient(circle,_rgba(255,165,0,0.05)_0%,_transparent_70%)]"></div>
                    <svg 
                      width="110" height="110" viewBox="0 0 100 100" 
                      style={{ transform: `rotate(${steeringRotation * 12}deg)`, transition: 'transform 0.05s linear' }}
                      className="drop-shadow-[0_0_15px_rgba(255,165,0,0.5)]"
                    >
                      <circle cx="50" cy="50" r="45" fill="none" stroke="#f97316" strokeWidth="6" strokeDasharray="8 4" opacity="0.4"/>
                      <circle cx="50" cy="50" r="45" fill="none" stroke="#ea580c" strokeWidth="4" />
                      <path d="M50 15 L50 85 M15 50 L85 50" stroke="#f97316" strokeWidth="3" />
                      <circle cx="50" cy="50" r="15" fill="#c2410c" stroke="#f97316" strokeWidth="2" />
                    </svg>
                  </div>

                  <div className="flex gap-4">
                    <button 
                      onMouseDown={() => setNavKey('NAV_LEFT', true)} onMouseUp={() => setNavKey('NAV_LEFT', false)} onMouseLeave={() => setNavKey('NAV_LEFT', false)}
                      className="flex-1 glass-panel h-20 border-orange-500/30 rounded-2xl flex items-center justify-center active:scale-90 active:bg-orange-500/20 shadow-lg transition-all"
                    >
                      <ChevronLeft size={36} className="text-orange-400" />
                    </button>
                    <button 
                      onMouseDown={() => setNavKey('NAV_RIGHT', true)} onMouseUp={() => setNavKey('NAV_RIGHT', false)} onMouseLeave={() => setNavKey('NAV_RIGHT', false)}
                      className="flex-1 glass-panel h-20 border-orange-500/30 rounded-2xl flex items-center justify-center active:scale-90 active:bg-orange-500/20 shadow-lg transition-all"
                    >
                      <ChevronRight size={36} className="text-orange-400" />
                    </button>
                  </div>

                  <div className="flex gap-4 h-24">
                    <button 
                      onMouseDown={() => setNavKey('NAV_BRAKE', true)} onMouseUp={() => setNavKey('NAV_BRAKE', false)} onMouseLeave={() => setNavKey('NAV_BRAKE', false)}
                      className="flex-1 glass-panel border-red-500/30 rounded-2xl flex flex-col items-center justify-center active:bg-red-500/20 transition-all group"
                    >
                      <span className="text-[8px] font-orbitron text-red-500 font-black mb-1 tracking-widest">BRAKE</span>
                      <div className="w-10 h-1 bg-red-900/50 rounded-full group-active:bg-red-500"></div>
                    </button>
                    <button 
                      onMouseDown={() => setNavKey('NAV_ACCEL', true)} onMouseUp={() => setNavKey('NAV_ACCEL', false)} onMouseLeave={() => setNavKey('NAV_ACCEL', false)}
                      className="flex-[1.5] bg-orange-600/20 hover:bg-orange-600/40 border-2 border-orange-500/40 rounded-2xl flex flex-col items-center justify-center active:bg-orange-400 active:scale-95 transition-all group shadow-[0_0_30px_rgba(255,165,0,0.1)]"
                    >
                      <span className="text-[8px] font-orbitron text-orange-400 group-active:text-white font-black mb-1 tracking-[0.2em] uppercase">Drive</span>
                      <Zap size={20} className="text-orange-400 group-active:text-white animate-pulse" />
                    </button>
                  </div>
                </div>
             )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default App;
