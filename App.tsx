
import React, { useState, useEffect, useCallback } from 'react';
import GameCanvas from './components/GameCanvas.tsx';
import { GameState, PlayerCarType } from './types.ts';
import { getAICommentary } from './services/geminiService.ts';
import { Trophy, Play, Zap, CarFront, Gauge, Pause, ChevronLeft, ChevronRight, Cpu, CheckCircle, Sun, SlidersHorizontal, Flag, Timer } from 'lucide-react';

const TOTAL_LEVELS = 10;

const App: React.FC = () => {
  const [gameState, setGameState] = useState<GameState>(GameState.START);
  const [currentLevel, setCurrentLevel] = useState(1);
  const [selectedCar, setSelectedCar] = useState<PlayerCarType>(PlayerCarType.SPEEDSTER);
  const [score, setScore] = useState(0);
  const [overtakes, setOvertakes] = useState(0);
  const [highScore, setHighScore] = useState(0);
  const [playerSpeed, setPlayerSpeed] = useState(0);
  const [steeringRotation, setSteeringRotation] = useState(0);
  const [steerSensitivity, setSteerSensitivity] = useState(1.0);
  const [aiComment, setAiComment] = useState("SYSTEM READY. WEATHER: CLEAR.");
  const [isTyping, setIsTyping] = useState(false);
  const [showLevelSplash, setShowLevelSplash] = useState(false);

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
        setAiComment("BREAK TIME. ENGINE COOLING.");
        return GameState.PAUSED;
      }
      if (prev === GameState.PAUSED) {
        setAiComment("RETURNING TO THE ASPHALT.");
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
    setAiComment("WRECKED. TOW TRUCK DISPATCHED.");
    const comment = await getAICommentary(finalScore, `crashed their car on Sector ${currentLevel} after overtaking ${overtakes} cars`);
    typeWriter(comment);
  }, [overtakes, currentLevel, typeWriter]);

  const handleLevelClear = useCallback(async (levelScore: number) => {
    if (currentLevel >= TOTAL_LEVELS) {
      setGameState(GameState.WIN);
      setAiComment("FINAL CHECKPOINT REACHED. COASTAL LEGEND.");
      const comment = await getAICommentary(levelScore, `conquered all 10 sectors of the coastal sprint!`);
      typeWriter(comment);
      
      if (levelScore > highScore) {
        setHighScore(levelScore);
        localStorage.setItem('neon_velocity_highscore', levelScore.toString());
      }
    } else {
      setGameState(GameState.LEVEL_CLEAR);
      setAiComment(`SECTOR ${currentLevel} SECURED. NEXT TARGET ACQUIRED.`);
      const comment = await getAICommentary(levelScore, `blasted through Sector ${currentLevel} with style`);
      typeWriter(comment);
    }
  }, [currentLevel, highScore, typeWriter]);

  const startNextLevel = useCallback(() => {
    setCurrentLevel(prev => prev + 1);
    setShowLevelSplash(true);
    setGameState(GameState.PLAYING);
    setAiComment(`ENTERING SECTOR ${currentLevel + 1}. EYES ON THE ROAD.`);
    setTimeout(() => setShowLevelSplash(false), 2000);
  }, [currentLevel]);

  const startGame = useCallback(() => {
    setCurrentLevel(1);
    setGameState(GameState.PLAYING);
    setShowLevelSplash(true);
    setScore(0);
    setOvertakes(0);
    setPlayerSpeed(0);
    setAiComment("IGNITION. WELCOME TO THE SPRINT.");
    setTimeout(() => setShowLevelSplash(false), 2000);
  }, []);

  const goToHome = useCallback(() => {
    setGameState(GameState.START);
    setAiComment("IDLE. READY FOR DEPARTURE.");
    setShowLevelSplash(false);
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
            <div className="h-[1px] w-16 bg-gradient-to-r from-transparent to-blue-500"></div>
            <Sun size={12} className="text-yellow-500" />
            <span className="text-[10px] font-orbitron tracking-[0.8em] text-blue-600 uppercase italic">10 Progressive Sectors</span>
            <div className="h-[1px] w-16 bg-gradient-to-l from-transparent to-blue-500"></div>
          </div>
          <h1 className="text-6xl md:text-8xl font-orbitron font-black text-slate-900 italic tracking-tighter drop-shadow-[0_2px_10px_rgba(0,0,0,0.1)]">
            CITY<span className="text-transparent bg-clip-text bg-gradient-to-b from-sky-400 to-blue-700 drop-shadow-[0_4px_15px_rgba(56,189,248,0.4)]">RASER</span>
          </h1>
        </div>

        <div className="flex flex-col lg:flex-row gap-8 items-stretch w-full justify-center">
          <div className="hidden lg:flex flex-col gap-4 w-64 justify-center">
            <div className="glass-panel p-6 rounded-[2rem] border-l-4 border-l-sky-500 space-y-2 transform hover:scale-105 transition-transform">
              <div className="flex items-center justify-between text-sky-600 text-[10px] font-bold uppercase tracking-widest">
                <span>Speedometer</span>
                <Gauge size={16} />
              </div>
              <div className="text-4xl font-orbitron font-bold text-slate-800 tracking-tighter tabular-nums">
                {playerSpeed}<span className="text-xs text-sky-500/50 ml-1">MPH</span>
              </div>
            </div>

            <div className="glass-panel p-6 rounded-[2rem] border-l-4 border-l-emerald-500 space-y-2 transform hover:scale-105 transition-transform">
              <div className="flex items-center justify-between text-emerald-600 text-[10px] font-bold uppercase tracking-widest">
                <span>Sector</span>
                <Flag size={16} />
              </div>
              <div className="text-4xl font-orbitron font-bold text-slate-800 tracking-tighter tabular-nums">
                {currentLevel}<span className="text-xs text-emerald-500/50 ml-1">/10</span>
              </div>
            </div>

            <div className="glass-panel p-6 rounded-[2rem] border-l-4 border-l-orange-500 space-y-2 transform hover:scale-105 transition-transform">
              <div className="flex items-center justify-between text-orange-600 text-[10px] font-bold uppercase tracking-widest">
                <span>Overtakes</span>
                <CarFront size={16} />
              </div>
              <div className="text-4xl font-orbitron font-bold text-slate-800 tracking-tighter tabular-nums">
                {overtakes.toString().padStart(2, '0')}
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-4 relative">
            <GameCanvas 
              gameState={gameState} 
              selectedCar={selectedCar}
              steerSensitivity={steerSensitivity}
              currentLevel={currentLevel}
              onGameOver={handleGameOver} 
              onWin={handleLevelClear}
              onScoreUpdate={setScore}
              onOvertake={setOvertakes}
              onSpeedUpdate={setPlayerSpeed}
              onVelocityChange={handleVelocityChange}
            />

            {showLevelSplash && (
              <div className="absolute inset-0 flex items-center justify-center z-40 pointer-events-none">
                 <div className="bg-slate-900/90 text-white p-12 rounded-[3rem] border-t-4 border-sky-400 animate-in zoom-in duration-300 flex flex-col items-center">
                    <span className="text-sky-400 font-orbitron font-black tracking-[0.5em] text-xs uppercase mb-2">Engaging</span>
                    <h2 className="text-6xl font-orbitron font-black italic">SECTOR {currentLevel}</h2>
                 </div>
              </div>
            )}

            {gameState === GameState.START && (
              <div className="absolute inset-0 bg-white/90 backdrop-blur-3xl flex flex-col items-center justify-center p-8 text-center animate-in fade-in duration-700 rounded-[2.5rem] border border-black/5 z-50">
                <div className="mb-6 space-y-1">
                  <h2 className="text-3xl font-orbitron font-black text-slate-900 tracking-[0.2em] uppercase">Coast Run</h2>
                  <p className="text-sky-600/80 text-[10px] tracking-[0.4em] uppercase italic">A High-Speed Progressive Journey</p>
                </div>
                
                <div className="grid grid-cols-3 gap-4 w-full mb-8 max-w-[440px]">
                  {(Object.keys(PlayerCarType) as Array<keyof typeof PlayerCarType>).map((carKey) => (
                    <button
                      key={carKey}
                      onClick={() => setSelectedCar(PlayerCarType[carKey])}
                      className={`group p-4 rounded-2xl border-2 transition-all flex flex-col items-center gap-2 ${
                        selectedCar === PlayerCarType[carKey] 
                        ? 'border-sky-500 bg-sky-500/10 shadow-[0_4px_15px_rgba(56,189,248,0.2)] scale-105' 
                        : 'border-slate-200 bg-slate-50 hover:border-slate-300'
                      }`}
                    >
                      <div className={`w-2 h-2 rounded-full ${selectedCar === PlayerCarType[carKey] ? 'bg-sky-500 shadow-[0_0_8px_rgba(56,189,248,0.8)]' : 'bg-slate-300'}`}></div>
                      <span className="text-[10px] font-orbitron font-black tracking-widest text-slate-700">{carKey}</span>
                    </button>
                  ))}
                </div>

                <button 
                  onClick={startGame}
                  className="w-full max-w-[380px] relative group bg-sky-600 hover:bg-sky-500 text-white font-orbitron font-black py-6 rounded-[1.5rem] transition-all hover:scale-[1.03] shadow-[0_10px_30px_rgba(2,132,199,0.3)] border-2 border-sky-400/40 overflow-hidden"
                >
                  <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/40 to-transparent translate-x-[-100%] group-hover:translate-x-[100%] transition-transform duration-1000"></div>
                  <div className="flex items-center justify-center gap-4">
                    <Play size={24} className="fill-white" />
                    <span className="text-2xl tracking-[0.2em]">IGNITE ENGINE</span>
                  </div>
                </button>
              </div>
            )}

            {gameState === GameState.LEVEL_CLEAR && (
              <div className="absolute inset-0 bg-white/95 backdrop-blur-3xl flex flex-col items-center justify-center p-8 text-center animate-in zoom-in duration-500 rounded-[2.5rem] border-2 border-emerald-400/40 z-50">
                <div className="bg-emerald-500 p-6 rounded-full mb-8 shadow-xl">
                  <CheckCircle size={48} className="text-white" />
                </div>
                <h2 className="text-5xl font-orbitron font-black text-slate-900 mb-2 italic tracking-tighter uppercase">SECTOR {currentLevel} CLEAR</h2>
                <div className="flex flex-col gap-4 w-full max-w-[300px] mt-8">
                  <button onClick={startNextLevel} className="w-full bg-emerald-600 text-white font-orbitron font-black py-5 rounded-2xl hover:scale-[1.05] text-xl shadow-xl transition-all">START SECTOR {currentLevel + 1}</button>
                  <button onClick={goToHome} className="w-full bg-white text-slate-600 font-orbitron font-bold py-3 rounded-2xl border-2 border-slate-200 hover:border-slate-300 transition-all text-xs">EXIT TO MENU</button>
                </div>
              </div>
            )}

            {gameState === GameState.PAUSED && (
              <div className="absolute inset-0 bg-white/60 backdrop-blur-xl flex flex-col items-center justify-center p-8 text-center animate-in fade-in duration-300 rounded-[2.5rem] z-40 border border-black/5">
                <h2 className="text-5xl font-orbitron font-black text-slate-900 mb-10 tracking-[0.2em] italic">PAUSED</h2>
                <div className="flex flex-col gap-4 w-full max-w-[300px]">
                  <button 
                    onClick={togglePause} 
                    className="w-full bg-sky-600 text-white font-orbitron font-black py-5 rounded-2xl hover:scale-[1.05] hover:bg-sky-500 transition-all text-xl shadow-[0_10px_30px_rgba(2,132,199,0.3)]"
                  >
                    CONTINUE
                  </button>
                  <button 
                    onClick={goToHome} 
                    className="w-full bg-white text-slate-500 font-orbitron font-bold py-4 rounded-2xl border-2 border-slate-200 hover:border-slate-400 hover:text-slate-800 transition-all text-sm"
                  >
                    RETURN TO MENU
                  </button>
                </div>
              </div>
            )}

            {gameState === GameState.WIN && (
              <div className="absolute inset-0 bg-sky-50/95 backdrop-blur-3xl flex flex-col items-center justify-center p-8 text-center animate-in zoom-in duration-500 rounded-[2.5rem] border-2 border-sky-300/50 z-50">
                <div className="bg-white p-6 rounded-full mb-8 border-2 border-sky-400 shadow-[0_10px_30px_rgba(2,132,199,0.2)]">
                  <Trophy size={48} className="text-sky-500" />
                </div>
                <h2 className="text-5xl font-orbitron font-black text-slate-900 mb-8 italic tracking-tighter uppercase">COASTAL LEGEND</h2>
                <p className="text-sky-700 font-black mb-8">ALL 10 SECTORS CONQUERED</p>
                <div className="flex flex-col gap-4 w-full max-w-[300px]">
                  <button onClick={startGame} className="w-full bg-sky-600 text-white font-orbitron font-black py-4 rounded-2xl hover:scale-[1.05] text-xl shadow-xl">START NEW RUN</button>
                  <button onClick={goToHome} className="w-full bg-white text-slate-600 font-orbitron font-bold py-4 rounded-2xl border-2 border-slate-200 hover:border-slate-300 transition-all text-sm">MAIN MENU</button>
                </div>
              </div>
            )}

            {gameState === GameState.GAMEOVER && (
              <div className="absolute inset-0 bg-orange-50/95 backdrop-blur-3xl flex flex-col items-center justify-center p-8 text-center animate-in zoom-in duration-500 rounded-[2.5rem] border-2 border-orange-300/50 z-50">
                <h2 className="text-6xl font-orbitron font-black text-orange-600 mb-8 italic tracking-tighter drop-shadow-[0_2px_10px_rgba(0,0,0,0.05)]">WRECKED</h2>
                <p className="text-slate-600 font-bold mb-8 uppercase">Sector {currentLevel} claimed another one.</p>
                <div className="flex flex-col gap-4 w-full max-w-[300px]">
                  <button onClick={startGame} className="w-full bg-orange-600 text-white font-orbitron font-black py-4 rounded-2xl hover:bg-orange-500 hover:scale-[1.05] text-xl shadow-xl">RETRY RUN</button>
                  <button onClick={goToHome} className="w-full bg-white text-slate-600 font-orbitron font-bold py-4 rounded-2xl border-2 border-slate-200 hover:border-slate-300 transition-all text-sm">MAIN MENU</button>
                </div>
              </div>
            )}
          </div>

          <div className="w-full lg:w-80 flex flex-col gap-4 justify-start">
             <div className="glass-panel p-6 rounded-[2rem] border-t-4 border-t-sky-500 flex flex-col min-h-[140px] relative overflow-hidden group">
                <div className="flex items-center gap-3 text-sky-600 text-[10px] font-black uppercase tracking-[0.4em] mb-4">
                  <Cpu size={18} />
                  <span>Radio Feed</span>
                </div>
                <div className="text-lg font-bold text-slate-700 leading-tight italic font-orbitron">
                  "{aiComment}"
                  {isTyping && <span className="inline-block w-2 h-6 bg-sky-500 ml-2 animate-pulse"></span>}
                </div>
             </div>

             <div className="glass-panel p-6 rounded-[2rem] border-t-4 border-t-orange-400 flex flex-col gap-3">
                <div className="flex items-center justify-between text-orange-600 text-[10px] font-black uppercase tracking-[0.4em]">
                  <div className="flex items-center gap-2">
                    <SlidersHorizontal size={16} />
                    <span>Steer Mult</span>
                  </div>
                  <span className="text-orange-500">{steerSensitivity.toFixed(1)}x</span>
                </div>
                <input 
                  type="range" 
                  min="0.5" 
                  max="2.5" 
                  step="0.1" 
                  value={steerSensitivity} 
                  onChange={(e) => setSteerSensitivity(parseFloat(e.target.value))}
                  className="w-full h-2 bg-orange-100 rounded-lg appearance-none cursor-pointer accent-orange-500"
                />
             </div>

             {(gameState === GameState.PLAYING || gameState === GameState.PAUSED) && (
                <div className="flex flex-col gap-4">
                  <div className="glass-panel p-4 rounded-[2.5rem] flex items-center justify-center relative bg-white/40 shadow-xl h-36">
                    <svg 
                      width="110" height="110" viewBox="0 0 100 100" 
                      style={{ transform: `rotate(${steeringRotation * 12}deg)`, transition: 'transform 0.05s linear' }}
                    >
                      <circle cx="50" cy="50" r="45" fill="none" stroke="#0ea5e9" strokeWidth="6" strokeDasharray="8 4" opacity="0.2"/>
                      <circle cx="50" cy="50" r="45" fill="none" stroke="#0284c7" strokeWidth="4" />
                      <path d="M50 15 L50 85 M15 50 L85 50" stroke="#0ea5e9" strokeWidth="3" />
                      <circle cx="50" cy="50" r="15" fill="#e0f2fe" stroke="#0284c7" strokeWidth="2" />
                    </svg>
                  </div>

                  <div className="flex gap-4">
                    <button 
                      onMouseDown={() => setNavKey('NAV_LEFT', true)} onMouseUp={() => setNavKey('NAV_LEFT', false)} onMouseLeave={() => setNavKey('NAV_LEFT', false)}
                      className="flex-1 glass-panel h-20 border-slate-200 rounded-2xl flex items-center justify-center active:scale-90 active:bg-sky-100 shadow-md transition-all"
                    >
                      <ChevronLeft size={36} className="text-sky-600" />
                    </button>
                    <button 
                      onMouseDown={() => setNavKey('NAV_RIGHT', true)} onMouseUp={() => setNavKey('NAV_RIGHT', false)} onMouseLeave={() => setNavKey('NAV_RIGHT', false)}
                      className="flex-1 glass-panel h-20 border-slate-200 rounded-2xl flex items-center justify-center active:scale-90 active:bg-sky-100 shadow-md transition-all"
                    >
                      <ChevronRight size={36} className="text-sky-600" />
                    </button>
                  </div>

                  <div className="flex gap-4 h-24">
                    <button 
                      onMouseDown={() => setNavKey('NAV_BRAKE', true)} onMouseUp={() => setNavKey('NAV_BRAKE', false)} onMouseLeave={() => setNavKey('NAV_BRAKE', false)}
                      className="flex-1 glass-panel border-orange-200 rounded-2xl flex flex-col items-center justify-center active:bg-orange-100 transition-all group"
                    >
                      <span className="text-[8px] font-orbitron text-orange-600 font-black mb-1 tracking-widest uppercase">Brake</span>
                      <div className="w-10 h-1 bg-orange-200 rounded-full group-active:bg-orange-500"></div>
                    </button>
                    <button 
                      onMouseDown={() => setNavKey('NAV_ACCEL', true)} onMouseUp={() => setNavKey('NAV_ACCEL', false)} onMouseLeave={() => setNavKey('NAV_ACCEL', false)}
                      className="flex-[1.5] bg-sky-600/10 hover:bg-sky-600/20 border-2 border-sky-500/20 rounded-2xl flex flex-col items-center justify-center active:bg-sky-600 active:text-white transition-all group shadow-sm"
                    >
                      <span className="text-[8px] font-orbitron text-sky-700 group-active:text-white font-black mb-1 tracking-[0.2em] uppercase">Engage</span>
                      <Zap size={20} className="text-sky-600 group-active:text-white" />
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
