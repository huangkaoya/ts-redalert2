import { raceVehicleBalance } from "./RaceBalance";

export type RaceWeaponKind = "shell" | "missile" | "tesla" | "prism";
export interface RaceWeaponSpec {
  kind: RaceWeaponKind;
  damage: number;
  range: number;
  cooldown: number;
  speed: number;
  report: string;
  guaranteed?: boolean;
  spread?: number;
  muzzle?: { forward: number; lateral: number; vertical: number };
  /** Original art TurretOffset, in leptons along the hull's forward axis. */
  turretOffset?: number;
}

/** Keep mounted weapon identity, FLH and sound; handling and combat use the race balance table. */
export function raceWeaponFromRules(weapon: {
  damage: number; range: number; rof: number; iniSpeed: number;
  isElectricBolt: boolean; isLaser: boolean; projectile: string; report: string[];
}, guided: boolean, muzzle?: { forward: number; lateral: number; vertical: number }, vehicleName = "", turretOffset = 0): RaceWeaponSpec {
  const kind = weapon.isElectricBolt ? "tesla" : weapon.isLaser ? "prism" : guided ? "missile" : "shell";
  const balance = raceVehicleBalance(vehicleName);
  return {
    kind,
    damage: balance.damage,
    range: balance.range * 256,
    cooldown: balance.cooldown,
    speed: balance.projectileSpeed,
    guaranteed: balance.guaranteed,
    spread: balance.spread,
    report: weapon.report[0] ?? "",
    muzzle: muzzle && { ...muzzle },
    turretOffset,
  };
}
