
export enum GameState {
  START = 'START',
  PLAYING = 'PLAYING',
  PAUSED = 'PAUSED',
  LEVEL_CLEAR = 'LEVEL_CLEAR',
  GAMEOVER = 'GAMEOVER',
  WIN = 'WIN'
}

export enum VehicleType {
  CAR = 'CAR',
  BIKE = 'BIKE'
}

export enum PlayerCarType {
  SPEEDSTER = 'SPEEDSTER',
  MUSCLE = 'MUSCLE',
  RETRO = 'RETRO'
}

export interface GameObject {
  x: number;
  y: number; // Used for Z-axis in 3D mapping for logic compatibility
  width: number;
  height: number;
  color: string;
}

export interface Enemy extends GameObject {
  speed: number;
  type: VehicleType;
  overtaken: boolean;
  behavior: 'chaser' | 'normal';
}

export interface Commentary {
  text: string;
  type: 'info' | 'burn' | 'cheer';
}
