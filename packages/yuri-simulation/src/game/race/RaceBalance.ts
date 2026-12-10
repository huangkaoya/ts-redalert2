export const RACE_REPAIR_COST = 20;
export const RACE_CHECKPOINT_REWARD = 2000;
export const RACE_KILL_REWARD = 5000;

export interface RaceVehicleBalance {
  health: number;
  maxSpeed: number;
  accel: number;
  turnRate: number;
  mass: number;
  damage: number;
  range: number;
  cooldown: number;
  projectileSpeed: number;
  guaranteed: boolean;
  spread: number;
  sway: number;
  rollLimit: number;
  landingSpeed: number;
  fallImmune: boolean;
}

// Speed is deliberately compressed: 234 / 212 = 1.104. At equal boost a
// light car needs over 7 seconds to open a short beam's entire firing range.
const BALANCE: Record<string, RaceVehicleBalance> = {
  FV:   { health: 720, maxSpeed: 234, accel: 17.2, turnRate: 9.7, mass: 88, damage: 105, range: 30, cooldown: 13, projectileSpeed: 470, guaranteed: true, spread: 0, sway: 1.7, rollLimit: .74, landingSpeed: 110, fallImmune: true },
  HTK:  { health: 760, maxSpeed: 230, accel: 17.5, turnRate: 10, mass: 92, damage: 98, range: 32, cooldown: 12, projectileSpeed: 650, guaranteed: true, spread: 0, sway: 1.76, rollLimit: .72, landingSpeed: 110, fallImmune: true },
  BGGY: { health: 780, maxSpeed: 232, accel: 17, turnRate: 9.5, mass: 94, damage: 110, range: 31, cooldown: 14, projectileSpeed: 460, guaranteed: true, spread: 0, sway: 1.62, rollLimit: .77, landingSpeed: 110, fallImmune: true },
  SREF: { health: 1000, maxSpeed: 212, accel: 15.5, turnRate: 8.3, mass: 130, damage: 500, range: 10, cooldown: 26, projectileSpeed: 640, guaranteed: true, spread: 0, sway: .65, rollLimit: 1.35, landingSpeed: 130, fallImmune: false },
  TTNK: { health: 1040, maxSpeed: 214, accel: 15.2, turnRate: 8, mass: 138, damage: 540, range: 9.5, cooldown: 28, projectileSpeed: 640, guaranteed: true, spread: 0, sway: .60, rollLimit: 1.4, landingSpeed: 135, fallImmune: false },
  MTNK: { health: 1000, maxSpeed: 224, accel: 16.8, turnRate: 9.2, mass: 105, damage: 245, range: 22, cooldown: 19, projectileSpeed: 650, guaranteed: false, spread: .011, sway: 1.05, rollLimit: 1.06, landingSpeed: 112, fallImmune: false },
  LTNK: { health: 960, maxSpeed: 227, accel: 17, turnRate: 9.6, mass: 100, damage: 230, range: 23, cooldown: 18, projectileSpeed: 670, guaranteed: false, spread: .016, sway: 1.14, rollLimit: 1.02, landingSpeed: 110, fallImmune: false },
  HTNK: { health: 1080, maxSpeed: 221, accel: 16.2, turnRate: 8.8, mass: 116, damage: 275, range: 22.5, cooldown: 21, projectileSpeed: 630, guaranteed: false, spread: .014, sway: .98, rollLimit: 1.10, landingSpeed: 116, fallImmune: false },
  APOC: { health: 1480, maxSpeed: 216, accel: 14.8, turnRate: 8.1, mass: 165, damage: 320, range: 16, cooldown: 24, projectileSpeed: 610, guaranteed: false, spread: .020, sway: .58, rollLimit: 1.42, landingSpeed: 140, fallImmune: false },
  HOWI: { health: 1420, maxSpeed: 215, accel: 15, turnRate: 8.2, mass: 160, damage: 305, range: 16.5, cooldown: 23, projectileSpeed: 620, guaranteed: false, spread: .018, sway: .62, rollLimit: 1.38, landingSpeed: 135, fallImmune: false },
};

export function raceVehicleBalance(vehicle: string): RaceVehicleBalance {
  const balance = BALANCE[vehicle];
  if (!balance) throw new Error(`Unknown race balance vehicle ${vehicle}`);
  return balance;
}

export const raceStability = raceVehicleBalance;

export const RACE_GUIDED_ROCKET_DAMAGE = 650;
export const RACE_DRONE_HEALTH = 180;
export const RACE_DRONE_DAMAGE = 60;
export const RACE_DRONE_SPEED = 305;
