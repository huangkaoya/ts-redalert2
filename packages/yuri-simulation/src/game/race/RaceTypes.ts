import type { RaceItemId, RaceSkillId } from "./RaceCatalog";
import type { RaceWeaponKind, RaceWeaponSpec } from "./RaceWeapons";

export interface RaceInputState {
  steer: number;
  throttle: number;
  brake: number;
  /** Legacy flag; physics derives drift from brake + steer. */
  drift: boolean;
  useItem: boolean;
  useSkill: boolean;
  /** Momentary request, carried in the existing input packet's fourth flag bit. */
  reset: boolean;
  fire: boolean;
  itemSlot: number;
  /** -1: automatic. 0..7: car slot. 8+: monotonic drone id + 8. */
  targetIndex: number;
}

export interface RaceCheckpoint {
  x: number;
  y: number;
  facing?: number;
}

export interface RaceSurface {
  height: number;
  water: boolean;
  landable: boolean;
  boundary: boolean;
  obstacleTop: number | undefined;
}

export interface RaceRepairDepot extends RaceCheckpoint {
  id: number;
  facing: number;
}

export interface RaceCarState {
  playerName: string;
  vehicleName: string;
  turretFacing: number;
  targetIndex: number;
  fireCooldown: number;
  weapon: RaceWeaponSpec;
  skill: RaceSkillId;
  skillMax: number;
  skillCharge: number;
  mass: number;
  accel: number;
  maxSpeed: number;
  turnRate: number;
  x: number;
  y: number;
  facing: number;
  velX: number;
  velY: number;
  z: number;
  velZ: number;
  airborne: boolean;
  roll: number;
  pitch: number;
  rollVelocity: number;
  pitchVelocity: number;
  lastSlope: number;
  respawnTicks: number;
  respawnSerial: number;
  respawnX: number;
  respawnY: number;
  respawnFacing: number;
  wreckReason: "none" | "water" | "rollover" | "destroyed" | "reset";
  credits: number;
  repairDepotId: number;
  repairTicks: number;
  repairPhase: "none" | "lifting" | "repairing" | "lowering";
  health: number;
  maxHealth: number;
  kills: number;
  retiredReason: "resigned" | "dropped" | undefined;
  drifting: boolean;
  driftCharge: number;
  inventory: Array<RaceItemId | undefined>;
  selectedItemSlot: number;
  nextCheckpoint: number;
  lap: number;
  finishedTick: number | undefined;
  stunTicks: number;
  nitroTicks: number;
  shieldTicks: number;
  cloakTicks: number;
  slowTicks: number;
  invertSteerTicks: number;
  oilTicks: number;
}

export interface RaceItemPickup {
  id: number;
  x: number;
  y: number;
  kind: RaceItemId;
  cooldown: number;
  collectedTick: number;
  collectedBy: string | undefined;
}

export interface RaceHazard {
  owner: string;
  x: number;
  y: number;
  ticks: number;
}

export interface RaceSnapshot {
  tick: number;
  countdown: number;
  lapsToWin: number;
  finished: boolean;
  winnerName: string | undefined;
  cars: RaceCarState[];
  items: RaceItemPickup[];
  hazards: RaceHazard[];
  projectiles: RaceProjectile[];
  drones: RaceDroneState[];
  events: RaceEffectEvent[];
  message: string | undefined;
}

export const EMPTY_RACE_INPUT: RaceInputState = {
  steer: 0,
  throttle: 0,
  brake: 0,
  drift: false,
  useItem: false,
  useSkill: false,
  reset: false,
  fire: false,
  itemSlot: 0,
  targetIndex: -1,
};

export interface RaceProjectile {
  id: number; owner: string; target: number; kind: RaceWeaponKind;
  x: number; y: number; z: number; vx: number; vy: number; vz: number;
  damage: number; speed: number; ticks: number; slow: number; stun: number;
  /** A lofted, map-wide missile locks the first-place racer at launch. */
  leaderStrike?: { duration: number; age: number; startZ: number; ceiling: number; respawnSerial: number };
  guidedStrike?: { duration: number; age: number; startZ: number; ceiling: number; respawnSerial: number; item: boolean };
}

export interface RaceDroneState {
  id: number;
  owner: string;
  x: number; y: number; z: number; facing: number;
  health: number;
  target: number;
  phase: "hunting" | "attached";
  age: number;
  biteTicks: number;
  pathTicks: number;
  path: RaceCheckpoint[];
  cursor: number;
}
export interface RaceAttackRequest {
  owner: string; targetIndex: number; weapon: RaceWeaponSpec;
  slow: number; stun: number; remaining: number; delay: number; expires: number;
}
export type RaceEventKind = RaceWeaponKind | "blast" | "toxin" | "chaos";
export interface RaceEffectEvent {
  droneId?: number;
  id: number; tick: number; owner: string;
  type: "shot" | "impact" | "pickup" | "item" | "skill" | "reset" | "respawn" | "checkpoint" | "wreck" | "repair" | "kill";
  kind: RaceEventKind;
  x: number; y: number; z: number; tx: number; ty: number; tz: number;
  sound: string;
  detail: string;
}
