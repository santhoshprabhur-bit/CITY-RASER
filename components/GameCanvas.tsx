
import React, { useEffect, useRef, useCallback } from 'react';
import * as THREE from 'three';
import { GameState, Enemy, VehicleType, PlayerCarType } from '../types.ts';

interface GameCanvasProps {
  gameState: GameState;
  selectedCar: PlayerCarType;
  steerSensitivity: number;
  currentLevel: number;
  onGameOver: (score: number) => void;
  onWin: (score: number, overtakes: number) => void;
  onScoreUpdate: (score: number) => void;
  onOvertake: (count: number) => void;
  onSpeedUpdate: (speed: number) => void;
  onVelocityChange: (vel: number) => void;
}

const CANVAS_WIDTH = 560;
const CANVAS_HEIGHT = 700;

// Level targets: progress through sectors
const getLevelTarget = (level: number) => 5000 + (level * 3000);

// --- Base Physics Constants ---
const BASE_LATERAL_ACCEL = 0.22;
const LATERAL_FRICTION = 0.85;
const MAX_LATERAL_VEL = 2.0;

const WORLD_MIN_SPEED = 0.8;    
const WORLD_ACCEL_RATE = 0.12;  
const WORLD_BRAKE_RATE = 0.25;  
const WORLD_DRIFT_RATE = 0.05;  

const PLAYER_Z_BASE = 15;
const PLAYER_Z_FRONT = 8; 
const PLAYER_Z_BACK = 24; 

const GameCanvas: React.FC<GameCanvasProps> = ({ 
  gameState, selectedCar, steerSensitivity, currentLevel, onGameOver, onWin, onScoreUpdate, onOvertake, onSpeedUpdate, onVelocityChange 
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const playerMeshRef = useRef<THREE.Group | null>(null);
  const enemyMeshesRef = useRef<Map<Enemy, THREE.Group>>(new Map());
  const roadMeshesRef = useRef<THREE.Group | null>(null);
  const requestRef = useRef<number | undefined>(undefined);
  
  const playerLogic = useRef({ x: 0, z: PLAYER_Z_BASE, velX: 0 });
  const enemiesRef = useRef<Enemy[]>([]);
  const currentLevelScoreRef = useRef(0);
  const totalScoreRef = useRef(0);
  const overtakeRef = useRef(0);
  const currentWorldSpeedRef = useRef(WORLD_MIN_SPEED);
  const keysPressed = useRef<{ [key: string]: boolean }>({});
  const shakeRef = useRef(0);

  const propsRef = useRef({ onGameOver, onWin, onScoreUpdate, onOvertake, onSpeedUpdate, onVelocityChange, gameState, selectedCar, steerSensitivity, currentLevel });
  useEffect(() => {
    propsRef.current = { onGameOver, onWin, onScoreUpdate, onOvertake, onSpeedUpdate, onVelocityChange, gameState, selectedCar, steerSensitivity, currentLevel };
    
    // Dynamically update background colors based on level
    if (sceneRef.current) {
        let skyColor = 0x87CEEB; // Default Sector 1-3
        if (currentLevel > 3 && currentLevel <= 6) skyColor = 0x56a5c4; // Afternoon Sector 4-6
        if (currentLevel > 6 && currentLevel <= 8) skyColor = 0x2e8cb3; // Deep Noon Sector 7-8
        if (currentLevel > 8) skyColor = 0x0ea5e9; // Overdrive Sky Sector 9-10
        
        sceneRef.current.background = new THREE.Color(skyColor);
        sceneRef.current.fog = new THREE.FogExp2(skyColor, 0.002);
    }
  }, [onGameOver, onWin, onScoreUpdate, onOvertake, onSpeedUpdate, onVelocityChange, gameState, selectedCar, steerSensitivity, currentLevel]);

  const createVehicle = (type: PlayerCarType | VehicleType, isPlayer: boolean, isChaser: boolean = false) => {
    const group = new THREE.Group();
    let bodyColor = 0xcccccc;
    if (isPlayer) {
      if (type === PlayerCarType.SPEEDSTER) bodyColor = 0xff3333;
      if (type === PlayerCarType.MUSCLE) bodyColor = 0x3399ff;
      if (type === PlayerCarType.RETRO) bodyColor = 0xffcc00;
    } else {
      bodyColor = isChaser ? 0x222222 : [0xeeeeee, 0xaaaaaa, 0x444444, 0x336699, 0xffffff][Math.floor(Math.random() * 5)];
    }

    const matBody = new THREE.MeshStandardMaterial({ color: bodyColor, metalness: 0.5, roughness: 0.2 });
    const matGlass = new THREE.MeshStandardMaterial({ color: 0x88ccff, metalness: 0.9, roughness: 0.1, transparent: true, opacity: 0.7 });
    const matTyre = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.9 });
    const matTail = new THREE.MeshBasicMaterial({ color: isChaser ? 0xff0000 : 0xcc0000 });
    const matHead = new THREE.MeshBasicMaterial({ color: 0xffffee });

    // Lorries (Trucks) have been removed. Standard car dimensions applied to all.
    const chassisWidth = 1.45;
    const chassisHeight = 0.65;
    const chassisLength = 3.2;

    const body = new THREE.Mesh(new THREE.BoxGeometry(chassisWidth, chassisHeight, chassisLength), matBody);
    body.position.y = 0.55;
    group.add(body);

    const cabinHeight = 0.55;
    const cabinLength = 1.7;
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(chassisWidth * 0.85, cabinHeight, cabinLength), matGlass);
    cabin.position.set(0, 0.55 + (chassisHeight/2) + (cabinHeight/2) - 0.1, 0.2);
    group.add(cabin);

    const wheelGeo = new THREE.CylinderGeometry(0.4, 0.4, 0.35, 16);
    const wheelPos = [
      { x: -chassisWidth/2 - 0.05, z: -chassisLength/3 },
      { x: chassisWidth/2 + 0.05, z: -chassisLength/3 },
      { x: -chassisWidth/2 - 0.05, z: chassisLength/3 },
      { x: chassisWidth/2 + 0.05, z: chassisLength/3 },
    ];
    wheelPos.forEach(w => {
      const wheel = new THREE.Mesh(wheelGeo, matTyre);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(w.x, 0.4, w.z);
      group.add(wheel);
    });

    const t1 = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.1, 0.1), matTail);
    t1.position.set(-chassisWidth/3, 0.65, chassisLength/2);
    group.add(t1);
    const t2 = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.1, 0.1), matTail);
    t2.position.set(chassisWidth/3, 0.65, chassisLength/2);
    group.add(t2);

    const h1 = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.2, 0.1), matHead);
    h1.position.set(-chassisWidth/3, 0.65, -chassisLength/2);
    group.add(h1);
    const h2 = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.2, 0.1), matHead);
    h2.position.set(chassisWidth/3, 0.65, -chassisLength/2);
    group.add(h2);

    return group;
  };

  const createRealisticRoad = () => {
    const group = new THREE.Group();
    const createSegment = (z: number) => {
      const seg = new THREE.Group();
      const asphalt = new THREE.Mesh(
        new THREE.PlaneGeometry(32, 100),
        new THREE.MeshStandardMaterial({ color: 0x444444, roughness: 0.8, metalness: 0.0 })
      );
      asphalt.rotation.x = -Math.PI / 2;
      asphalt.position.y = -0.05;
      seg.add(asphalt);

      const whiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
      const yellowMat = new THREE.MeshBasicMaterial({ color: 0xffdd00 });

      const lineLeft = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 100), yellowMat);
      lineLeft.rotation.x = -Math.PI / 2;
      lineLeft.position.set(-15, 0, 0);
      seg.add(lineLeft);

      const lineRight = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 100), whiteMat);
      lineRight.rotation.x = -Math.PI / 2;
      lineRight.position.set(15, 0, 0);
      seg.add(lineRight);

      for (let i = -50; i < 50; i += 15) {
        const d1 = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 8), whiteMat);
        d1.rotation.x = -Math.PI / 2;
        d1.position.set(-5, 0.01, i + 4);
        seg.add(d1);
        const d2 = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 8), whiteMat);
        d2.rotation.x = -Math.PI / 2;
        d2.position.set(5, 0.01, i + 4);
        seg.add(d2);
      }
      seg.position.z = z;
      return seg;
    };
    group.add(createSegment(0));
    group.add(createSegment(-100));
    group.add(createSegment(-200));
    return group;
  };

  useEffect(() => {
    if (!containerRef.current) return;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x87CEEB);
    scene.fog = new THREE.FogExp2(0x87CEEB, 0.002);
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(65, CANVAS_WIDTH / CANVAS_HEIGHT, 0.1, 3000);
    camera.position.set(0, 5, 30);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setSize(CANVAS_WIDTH, CANVAS_HEIGHT);
    renderer.setPixelRatio(window.devicePixelRatio);
    containerRef.current.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    const ambient = new THREE.AmbientLight(0xffffff, 0.9);
    scene.add(ambient);
    const sun = new THREE.DirectionalLight(0xffffff, 1.2);
    sun.position.set(100, 200, 100);
    scene.add(sun);

    const road = createRealisticRoad();
    scene.add(road);
    roadMeshesRef.current = road;

    const handleKey = (e: KeyboardEvent) => {
      if (e.type === 'keydown') keysPressed.current[e.code] = true;
      if (e.type === 'keyup') keysPressed.current[e.code] = false;
    };
    window.addEventListener('keydown', handleKey);
    window.addEventListener('keyup', handleKey);

    return () => {
      window.removeEventListener('keydown', handleKey);
      window.removeEventListener('keyup', handleKey);
      renderer.dispose();
    };
  }, []);

  const updatePlayerModel = useCallback(() => {
    if (!sceneRef.current) return;
    if (playerMeshRef.current) sceneRef.current.remove(playerMeshRef.current);
    playerMeshRef.current = createVehicle(propsRef.current.selectedCar, true);
    sceneRef.current.add(playerMeshRef.current);
  }, []);

  useEffect(() => { updatePlayerModel(); }, [selectedCar, updatePlayerModel]);

  const resetGame = useCallback(() => {
    const scene = sceneRef.current;
    if (!scene) return;
    playerLogic.current = { x: 0, z: PLAYER_Z_BASE, velX: 0 };
    enemiesRef.current.forEach(e => {
      const m = enemyMeshesRef.current.get(e);
      if (m) scene.remove(m);
    });
    enemyMeshesRef.current.clear();
    enemiesRef.current = [];
    currentLevelScoreRef.current = 0;
    
    if (propsRef.current.currentLevel === 1) {
      totalScoreRef.current = 0;
      overtakeRef.current = 0;
      propsRef.current.onOvertake(0);
    }
    
    currentWorldSpeedRef.current = WORLD_MIN_SPEED;
    shakeRef.current = 0;
    propsRef.current.onScoreUpdate(totalScoreRef.current);
    propsRef.current.onSpeedUpdate(0);
  }, []);

  useEffect(() => { 
    if (gameState === GameState.PLAYING) {
        resetGame();
    } 
  }, [gameState, currentLevel, resetGame]);

  const update = () => {
    const { gameState, steerSensitivity, currentLevel, onGameOver, onWin, onScoreUpdate, onOvertake, onSpeedUpdate, onVelocityChange } = propsRef.current;
    if (gameState === GameState.PAUSED || gameState !== GameState.PLAYING) return;

    // Progression difficulty tuning
    const levelMaxSpeed = 5.2 + (currentLevel * 0.4);
    const spawnRate = 0.045 + (currentLevel * 0.007);
    const chaserSpeedBonus = 0.6 + (currentLevel * 0.25);
    const maxEnemies = 7 + currentLevel;

    const isAcc = keysPressed.current['ArrowUp'] || keysPressed.current['KeyW'] || keysPressed.current['NAV_ACCEL'];
    const isBrk = keysPressed.current['ArrowDown'] || keysPressed.current['KeyS'] || keysPressed.current['NAV_BRAKE'];
    const p = playerLogic.current;

    if (isAcc) currentWorldSpeedRef.current += WORLD_ACCEL_RATE;
    else if (isBrk) currentWorldSpeedRef.current -= WORLD_BRAKE_RATE;
    else {
      if (currentWorldSpeedRef.current > WORLD_MIN_SPEED) currentWorldSpeedRef.current -= WORLD_DRIFT_RATE;
      else if (currentWorldSpeedRef.current < WORLD_MIN_SPEED) currentWorldSpeedRef.current += WORLD_DRIFT_RATE;
    }
    currentWorldSpeedRef.current = Math.max(0, Math.min(levelMaxSpeed, currentWorldSpeedRef.current));
    
    let targetZ = PLAYER_Z_BASE;
    if (isAcc) targetZ = PLAYER_Z_FRONT;
    if (isBrk) targetZ = PLAYER_Z_BACK;
    p.z += (targetZ - p.z) * 0.1;

    const isL = keysPressed.current['ArrowLeft'] || keysPressed.current['KeyA'] || keysPressed.current['NAV_LEFT'];
    const isR = keysPressed.current['ArrowRight'] || keysPressed.current['KeyD'] || keysPressed.current['NAV_RIGHT'];
    
    const appliedLateralAccel = BASE_LATERAL_ACCEL * (steerSensitivity || 1.0);
    
    if (isL) p.velX -= appliedLateralAccel;
    else if (isR) p.velX += appliedLateralAccel;
    else p.velX *= LATERAL_FRICTION;
    
    p.velX = Math.max(-MAX_LATERAL_VEL, Math.min(MAX_LATERAL_VEL, p.velX));
    p.x += p.velX;

    if (Math.abs(p.x) > 13) { p.x = Math.sign(p.x) * 13; p.velX *= -0.5; shakeRef.current = 5; }

    onVelocityChange(p.velX * 6.5);
    onSpeedUpdate(Math.floor(currentWorldSpeedRef.current * 85));

    if (roadMeshesRef.current) {
      roadMeshesRef.current.children.forEach(seg => {
        seg.position.z += currentWorldSpeedRef.current;
        if (seg.position.z > 150) seg.position.z -= 300;
      });
    }

    const frameScore = currentWorldSpeedRef.current * 15;
    currentLevelScoreRef.current += frameScore;
    totalScoreRef.current += frameScore;
    
    if (Math.floor(totalScoreRef.current) % 10 === 0) onScoreUpdate(Math.floor(totalScoreRef.current));
    
    const levelTarget = getLevelTarget(currentLevel);
    if (currentLevelScoreRef.current >= levelTarget) {
      onWin(Math.floor(totalScoreRef.current), overtakeRef.current);
    }

    if (Math.random() < spawnRate && enemiesRef.current.length < maxEnemies) {
      const activeChasers = enemiesRef.current.filter(e => e.behavior === 'chaser').length;
      const chaserLimit = Math.min(4, 1 + Math.floor(currentLevel/3));
      const behavior = (activeChasers < chaserLimit) ? (Math.random() < (0.3 + currentLevel * 0.03) ? 'chaser' : 'normal') : 'normal';
      
      const lane = Math.floor(Math.random() * 3) - 1;
      // Trucks (Lorry) removed. Always spawn CAR type for variety, or could add BIKE here if implemented.
      const type = VehicleType.CAR; 
      const enemy: Enemy = {
        x: lane * 9.5, y: -350,
        width: 2.5, height: 2.5, color: 'gray',
        speed: 0.5 + Math.random() * 1.5 + (behavior === 'chaser' ? chaserSpeedBonus : 0),
        type, overtaken: false,
        behavior
      };
      enemiesRef.current.push(enemy);
      const mesh = createVehicle(type, false, behavior === 'chaser');
      sceneRef.current?.add(mesh);
      enemyMeshesRef.current.set(enemy, mesh);
    }

    enemiesRef.current = enemiesRef.current.filter(e => {
      e.y += (currentWorldSpeedRef.current - e.speed);
      
      const m = enemyMeshesRef.current.get(e);
      if (m) {
        if (e.behavior === 'chaser' && e.y < p.z + 50) {
          const dx = p.x - e.x;
          const followSpeed = 0.13 + (currentLevel * 0.025);
          if (Math.abs(dx) > 0.3) e.x += Math.sign(dx) * followSpeed;
          m.rotation.y = THREE.MathUtils.lerp(m.rotation.y, (p.x - e.x) * 0.1, 0.15);
        }
        m.position.set(e.x, 0, e.y);
      }

      if (!e.overtaken && e.y > p.z + 5) {
        e.overtaken = true;
        overtakeRef.current++;
        onOvertake(overtakeRef.current);
      }

      const dx = Math.abs(e.x - p.x);
      const dz = Math.abs(e.y - p.z);
      if (dx < 2.0 && dz < 4.0) {
        shakeRef.current = 30;
        onGameOver(Math.floor(totalScoreRef.current));
        return false;
      }

      if (e.y > 150 || e.y < -450) {
        if (m) sceneRef.current?.remove(m);
        enemyMeshesRef.current.delete(e);
        return false;
      }
      return true;
    });

    if (cameraRef.current) {
      cameraRef.current.fov = 65 + (currentWorldSpeedRef.current * 7);
      cameraRef.current.updateProjectionMatrix();
      cameraRef.current.lookAt(p.x * 0.4, 2, p.z - 60);
    }
  };

  const draw = () => {
    const scene = sceneRef.current;
    const camera = cameraRef.current;
    const renderer = rendererRef.current;
    const pMesh = playerMeshRef.current;
    if (scene && camera && renderer && pMesh) {
      pMesh.position.set(playerLogic.current.x, 0, playerLogic.current.z);
      pMesh.rotation.y = -playerLogic.current.velX * 0.15;
      pMesh.rotation.z = -playerLogic.current.velX * 0.08;
      
      if (shakeRef.current > 0) {
        camera.position.x += (Math.random() - 0.5) * shakeRef.current * 0.2;
        camera.position.y += (Math.random() - 0.5) * shakeRef.current * 0.2;
        shakeRef.current *= 0.85;
      } else {
        camera.position.x = THREE.MathUtils.lerp(camera.position.x, playerLogic.current.x * 0.4, 0.1);
        camera.position.y = 5.8;
        camera.position.z = THREE.MathUtils.lerp(camera.position.z, playerLogic.current.z + 20, 0.1);
      }
      renderer.render(scene, camera);
    }
  };

  const loop = useCallback(() => {
    update();
    draw();
    requestRef.current = requestAnimationFrame(loop);
  }, []);

  useEffect(() => {
    requestRef.current = requestAnimationFrame(loop);
    return () => { if (requestRef.current) cancelAnimationFrame(requestRef.current); };
  }, [loop]);

  return (
    <div className={`relative w-[560px] h-[700px] border-[2px] border-slate-200 rounded-[2.5rem] overflow-hidden glass-panel shadow-[0_10px_50px_rgba(0,0,0,0.1)] ${shakeRef.current > 10 ? 'bg-orange-500/10' : ''}`}>
      <div className="absolute top-0 left-0 w-full h-3 bg-slate-100 z-20 overflow-hidden">
        <div 
          className="h-full bg-gradient-to-r from-sky-400 via-emerald-500 to-blue-600 transition-all duration-300 rounded-full shadow-[0_0_15px_rgba(16,185,129,0.5)]" 
          style={{ width: `${Math.min(100, (currentLevelScoreRef.current / getLevelTarget(currentLevel)) * 100)}%` }}
        />
      </div>
      <div ref={containerRef} className="w-full h-full cursor-none" />
      <div className="absolute inset-x-0 bottom-0 h-48 bg-gradient-to-t from-white/60 to-transparent pointer-events-none" />
      <div className="absolute bottom-6 left-8 flex flex-col gap-1 z-20 pointer-events-none">
         <span className="text-[10px] font-orbitron font-black text-slate-800/50 uppercase tracking-[0.3em]">Sector Progress</span>
         <span className="text-2xl font-orbitron font-black text-slate-900 drop-shadow-sm">{Math.min(100, Math.floor((currentLevelScoreRef.current / getLevelTarget(currentLevel)) * 100))}%</span>
      </div>
    </div>
  );
};

export default GameCanvas;
