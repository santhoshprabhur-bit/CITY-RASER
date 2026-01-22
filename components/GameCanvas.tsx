
import React, { useEffect, useRef, useCallback } from 'react';
import * as THREE from 'three';
import { GameState, Enemy, VehicleType, PlayerCarType } from '../types';

interface GameCanvasProps {
  gameState: GameState;
  selectedCar: PlayerCarType;
  onGameOver: (score: number) => void;
  onWin: (score: number, overtakes: number) => void;
  onScoreUpdate: (score: number) => void;
  onOvertake: (count: number) => void;
  onSpeedUpdate: (speed: number) => void;
  onVelocityChange: (vel: number) => void;
}

const CANVAS_WIDTH = 560;
const CANVAS_HEIGHT = 700;
const RACE_DISTANCE = 80000;

// --- Physics Constants ---
const LATERAL_ACCEL = 0.22;
const LATERAL_FRICTION = 0.85;
const MAX_LATERAL_VEL = 2.0;
const WORLD_MAX_SPEED = 5.2;     
const WORLD_MIN_SPEED = 0.8;    
const WORLD_ACCEL_RATE = 0.10;  
const WORLD_BRAKE_RATE = 0.20;  
const WORLD_DRIFT_RATE = 0.05;  

const PLAYER_Z_BASE = 15;
const PLAYER_Z_FRONT = 8; 
const PLAYER_Z_BACK = 24; 

const GameCanvas: React.FC<GameCanvasProps> = ({ 
  gameState, selectedCar, onGameOver, onWin, onScoreUpdate, onOvertake, onSpeedUpdate, onVelocityChange 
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
  const scoreRef = useRef(0);
  const overtakeRef = useRef(0);
  const currentWorldSpeedRef = useRef(WORLD_MIN_SPEED);
  const keysPressed = useRef<{ [key: string]: boolean }>({});
  const shakeRef = useRef(0);

  const propsRef = useRef({ onGameOver, onWin, onScoreUpdate, onOvertake, onSpeedUpdate, onVelocityChange, gameState, selectedCar });
  useEffect(() => {
    propsRef.current = { onGameOver, onWin, onScoreUpdate, onOvertake, onSpeedUpdate, onVelocityChange, gameState, selectedCar };
  }, [onGameOver, onWin, onScoreUpdate, onOvertake, onSpeedUpdate, onVelocityChange, gameState, selectedCar]);

  const createVehicle = (type: PlayerCarType | VehicleType, isPlayer: boolean, isChaser: boolean = false) => {
    const group = new THREE.Group();
    let bodyColor = 0x333333;
    if (isPlayer) {
      if (type === PlayerCarType.SPEEDSTER) bodyColor = 0xee0000;
      if (type === PlayerCarType.MUSCLE) bodyColor = 0x0088ff;
      if (type === PlayerCarType.RETRO) bodyColor = 0xffaa00;
    } else {
      bodyColor = isChaser ? 0x0d0d0d : [0x888888, 0xdddddd, 0x222222, 0x225522][Math.floor(Math.random() * 4)];
    }

    const matBody = new THREE.MeshStandardMaterial({ color: bodyColor, metalness: 0.9, roughness: 0.1 });
    const matGlass = new THREE.MeshStandardMaterial({ color: 0x050505, metalness: 1.0, roughness: 0.05, transparent: true, opacity: 0.95 });
    const matTyre = new THREE.MeshStandardMaterial({ color: 0x080808, roughness: 1.0 });
    const matTail = new THREE.MeshBasicMaterial({ color: isChaser ? 0xff4400 : 0xcc0000 });
    const matHead = new THREE.MeshBasicMaterial({ color: 0xffffcc });

    const isTruck = type === VehicleType.TRUCK;
    const chassisWidth = isTruck ? 2.0 : 1.45;
    const chassisHeight = isTruck ? 1.0 : 0.65;
    const chassisLength = isTruck ? 6.0 : 3.2;

    const body = new THREE.Mesh(new THREE.BoxGeometry(chassisWidth, chassisHeight, chassisLength), matBody);
    body.position.y = 0.55;
    group.add(body);

    const cabinHeight = isTruck ? 1.5 : 0.55;
    const cabinLength = isTruck ? 1.8 : 1.7;
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(chassisWidth * 0.85, cabinHeight, cabinLength), matGlass);
    cabin.position.set(0, 0.55 + (chassisHeight/2) + (cabinHeight/2) - 0.1, isTruck ? -1.8 : 0.2);
    group.add(cabin);

    // Wheels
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

    // Taillights
    const t1 = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.2, 0.1), matTail);
    t1.position.set(-chassisWidth/3, 0.65, chassisLength/2);
    group.add(t1);
    const t2 = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.2, 0.1), matTail);
    t2.position.set(chassisWidth/3, 0.65, chassisLength/2);
    group.add(t2);

    // Headlights (For player and general detail)
    const h1 = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.2, 0.1), matHead);
    h1.position.set(-chassisWidth/3, 0.65, -chassisLength/2);
    group.add(h1);
    const h2 = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.2, 0.1), matHead);
    h2.position.set(chassisWidth/3, 0.65, -chassisLength/2);
    group.add(h2);

    if (isPlayer) {
      // Add headlight beams for player
      const beamGeo = new THREE.ConeGeometry(3, 30, 16);
      const beamMat = new THREE.MeshBasicMaterial({ color: 0xffffaa, transparent: true, opacity: 0.1 });
      const beam1 = new THREE.Mesh(beamGeo, beamMat);
      beam1.rotation.x = -Math.PI / 2;
      beam1.position.set(-chassisWidth/3, 0.5, -15);
      group.add(beam1);
      const beam2 = new THREE.Mesh(beamGeo, beamMat);
      beam2.rotation.x = -Math.PI / 2;
      beam2.position.set(chassisWidth/3, 0.5, -15);
      group.add(beam2);
    }

    return group;
  };

  const createRealisticRoad = () => {
    const group = new THREE.Group();
    const createSegment = (z: number) => {
      const seg = new THREE.Group();
      const asphalt = new THREE.Mesh(
        new THREE.PlaneGeometry(30, 100),
        new THREE.MeshStandardMaterial({ color: 0x080808, roughness: 1.0, metalness: 0.0 })
      );
      asphalt.rotation.x = -Math.PI / 2;
      asphalt.position.y = -0.05;
      seg.add(asphalt);

      const whiteMat = new THREE.MeshBasicMaterial({ color: 0x888888 });
      const glowMat = new THREE.MeshBasicMaterial({ color: 0xff00ff }); // Synthwave vibe line

      const lineLeft = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 100), whiteMat);
      lineLeft.rotation.x = -Math.PI / 2;
      lineLeft.position.set(-14, 0, 0);
      seg.add(lineLeft);

      const lineRight = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 100), whiteMat);
      lineRight.rotation.x = -Math.PI / 2;
      lineRight.position.set(14, 0, 0);
      seg.add(lineRight);

      // Dashed lane lines
      for (let i = -50; i < 50; i += 15) {
        const d1 = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 8), whiteMat);
        d1.rotation.x = -Math.PI / 2;
        d1.position.set(-4.6, 0.01, i + 4);
        seg.add(d1);
        const d2 = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 8), whiteMat);
        d2.rotation.x = -Math.PI / 2;
        d2.position.set(4.6, 0.01, i + 4);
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
    scene.background = new THREE.Color(0x000002);
    scene.fog = new THREE.FogExp2(0x000002, 0.008);
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(65, CANVAS_WIDTH / CANVAS_HEIGHT, 0.1, 3000);
    camera.position.set(0, 5, 30);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setSize(CANVAS_WIDTH, CANVAS_HEIGHT);
    renderer.setPixelRatio(window.devicePixelRatio);
    containerRef.current.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    const ambient = new THREE.AmbientLight(0x202050, 0.5);
    scene.add(ambient);
    const sun = new THREE.DirectionalLight(0xffffff, 1.0);
    sun.position.set(50, 100, 50);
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
    scoreRef.current = 0;
    overtakeRef.current = 0;
    currentWorldSpeedRef.current = WORLD_MIN_SPEED;
    shakeRef.current = 0;
    propsRef.current.onScoreUpdate(0);
    propsRef.current.onOvertake(0);
    propsRef.current.onSpeedUpdate(0);
  }, []);

  useEffect(() => { if (gameState === GameState.PLAYING) resetGame(); }, [gameState, resetGame]);

  const update = () => {
    const { gameState, onGameOver, onWin, onScoreUpdate, onOvertake, onSpeedUpdate, onVelocityChange } = propsRef.current;
    if (gameState === GameState.PAUSED || gameState !== GameState.PLAYING) return;

    const isAcc = keysPressed.current['ArrowUp'] || keysPressed.current['KeyW'] || keysPressed.current['NAV_ACCEL'];
    const isBrk = keysPressed.current['ArrowDown'] || keysPressed.current['KeyS'] || keysPressed.current['NAV_BRAKE'];
    const p = playerLogic.current;

    // Acceleration Logic
    if (isAcc) currentWorldSpeedRef.current += WORLD_ACCEL_RATE;
    else if (isBrk) currentWorldSpeedRef.current -= WORLD_BRAKE_RATE;
    else {
      if (currentWorldSpeedRef.current > WORLD_MIN_SPEED) currentWorldSpeedRef.current -= WORLD_DRIFT_RATE;
      else if (currentWorldSpeedRef.current < WORLD_MIN_SPEED) currentWorldSpeedRef.current += WORLD_DRIFT_RATE;
    }
    currentWorldSpeedRef.current = Math.max(0, Math.min(WORLD_MAX_SPEED, currentWorldSpeedRef.current));
    
    // Z-Position Feedback
    let targetZ = PLAYER_Z_BASE;
    if (isAcc) targetZ = PLAYER_Z_FRONT;
    if (isBrk) targetZ = PLAYER_Z_BACK;
    p.z += (targetZ - p.z) * 0.1;

    // Lateral Steering
    const isL = keysPressed.current['ArrowLeft'] || keysPressed.current['KeyA'] || keysPressed.current['NAV_LEFT'];
    const isR = keysPressed.current['ArrowRight'] || keysPressed.current['KeyD'] || keysPressed.current['NAV_RIGHT'];
    if (isL) p.velX -= LATERAL_ACCEL;
    else if (isR) p.velX += LATERAL_ACCEL;
    else p.velX *= LATERAL_FRICTION;
    p.velX = Math.max(-MAX_LATERAL_VEL, Math.min(MAX_LATERAL_VEL, p.velX));
    p.x += p.velX;

    // Wall Hit
    if (Math.abs(p.x) > 12) { p.x = Math.sign(p.x) * 12; p.velX *= -0.5; shakeRef.current = 3; }

    onVelocityChange(p.velX * 6.5);
    onSpeedUpdate(Math.floor(currentWorldSpeedRef.current * 85));

    // Road Loop
    if (roadMeshesRef.current) {
      roadMeshesRef.current.children.forEach(seg => {
        seg.position.z += currentWorldSpeedRef.current;
        if (seg.position.z > 150) seg.position.z -= 300;
      });
    }

    scoreRef.current += currentWorldSpeedRef.current * 15;
    if (Math.floor(scoreRef.current) % 10 === 0) onScoreUpdate(Math.floor(scoreRef.current));
    if (scoreRef.current >= RACE_DISTANCE) onWin(Math.floor(scoreRef.current), overtakeRef.current);

    // AI Management
    if (Math.random() < 0.05 && enemiesRef.current.length < 10) {
      const activeChasers = enemiesRef.current.filter(e => e.behavior === 'chaser').length;
      const behavior = activeChasers < 2 ? 'chaser' : 'normal';
      
      const lane = Math.floor(Math.random() * 3) - 1;
      const type = Math.random() > 0.3 ? VehicleType.CAR : VehicleType.TRUCK;
      const enemy: Enemy = {
        x: lane * 9, y: -290,
        width: 2.5, height: 2.5, color: 'gray',
        speed: 0.5 + Math.random() * 1.0,
        type, overtaken: false,
        behavior
      };
      enemiesRef.current.push(enemy);
      const mesh = createVehicle(type, false, behavior === 'chaser');
      sceneRef.current?.add(mesh);
      enemyMeshesRef.current.set(enemy, mesh);
    }

    enemiesRef.current = enemiesRef.current.filter(e => {
      // Logic: distance closes based on relative speeds
      e.y += (currentWorldSpeedRef.current - e.speed);
      
      const m = enemyMeshesRef.current.get(e);
      if (m) {
        if (e.behavior === 'chaser' && e.y < p.z) {
          const dx = p.x - e.x;
          // Smarter chasing: try to block the player's path
          if (Math.abs(dx) > 0.2) e.x += Math.sign(dx) * 0.14;
          m.rotation.y = THREE.MathUtils.lerp(m.rotation.y, (p.x - e.x) * 0.08, 0.1);
        }
        m.position.set(e.x, 0, e.y);
      }

      // Overtake Logic
      if (!e.overtaken && e.y > p.z + 5) {
        e.overtaken = true;
        overtakeRef.current++;
        onOvertake(overtakeRef.current);
      }

      // Collision Check
      const dx = Math.abs(e.x - p.x);
      const dz = Math.abs(e.y - p.z);
      if (dx < 2.2 && dz < 4.2) {
        shakeRef.current = 25;
        onGameOver(Math.floor(scoreRef.current));
        return false;
      }

      if (e.y > 100 || e.y < -450) {
        if (m) sceneRef.current?.remove(m);
        enemyMeshesRef.current.delete(e);
        return false;
      }
      return true;
    });

    // Dynamic Camera FOV based on speed
    if (cameraRef.current) {
      cameraRef.current.fov = 65 + (currentWorldSpeedRef.current * 6);
      cameraRef.current.updateProjectionMatrix();
      cameraRef.current.lookAt(p.x * 0.4, 2, p.z - 50);
    }
  };

  const draw = () => {
    const scene = sceneRef.current;
    const camera = cameraRef.current;
    const renderer = rendererRef.current;
    const pMesh = playerMeshRef.current;
    if (scene && camera && renderer && pMesh) {
      pMesh.position.set(playerLogic.current.x, 0, playerLogic.current.z);
      pMesh.rotation.y = -playerLogic.current.velX * 0.12;
      pMesh.rotation.z = -playerLogic.current.velX * 0.05; // Body roll
      
      if (shakeRef.current > 0) {
        camera.position.x += (Math.random() - 0.5) * shakeRef.current * 0.18;
        camera.position.y += (Math.random() - 0.5) * shakeRef.current * 0.18;
        shakeRef.current *= 0.82;
      } else {
        camera.position.x = THREE.MathUtils.lerp(camera.position.x, playerLogic.current.x * 0.35, 0.08);
        camera.position.y = 5.5;
        camera.position.z = THREE.MathUtils.lerp(camera.position.z, playerLogic.current.z + 18, 0.08);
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
    <div className={`relative w-[560px] h-[700px] border-[2px] border-white/10 rounded-[2.5rem] overflow-hidden glass-panel shadow-[0_0_120px_rgba(0,0,0,0.8)] ${shakeRef.current > 5 ? 'bg-red-500/10' : ''}`}>
      <div className="absolute top-0 left-0 w-full h-3 bg-white/5 z-20 overflow-hidden">
        <div 
          className="h-full bg-gradient-to-r from-orange-500 via-yellow-400 to-red-600 shadow-[0_0_25px_#ffa500] transition-all duration-300 rounded-full" 
          style={{ width: `${Math.min(100, (scoreRef.current / RACE_DISTANCE) * 100)}%` }}
        />
      </div>
      <div ref={containerRef} className="w-full h-full cursor-none" />
      <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-black/80 to-transparent pointer-events-none" />
    </div>
  );
};

export default GameCanvas;
