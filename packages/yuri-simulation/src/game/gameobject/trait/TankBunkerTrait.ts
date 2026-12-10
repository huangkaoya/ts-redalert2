import { NotifyDestroy } from './interface/NotifyDestroy';
import { NotifySell } from './interface/NotifySell';
import type { DockManager } from './DockTypes';

export interface TankBunkerCombatDamage {
  bunkerDamageMultiplier?: number;
  bunkerRofMultiplier?: number;
  bunkerWeaponRangeBonus?: number;
}

export interface TankBunkerUnit {
  rules: { bunkerable: boolean };
  isVehicle(): boolean;
  isDestroyed: boolean;
}

export interface TankBunkerBuilding {
  isDestroyed: boolean;
  dockTrait?: Pick<
    DockManager<TankBunkerUnit>,
    'getDockedUnits' | 'hasDockedUnits' | 'getAvailableDockCount' | 'undockUnit'
  >;
  healthTrait: { health: number };
}

/**
 * YR Tank Bunker (`Bunker=yes`): building-side occupancy helpers + CombatDamage
 * bonus multipliers for the docked bunkerable vehicle.
 *
 * Physical enter/exit reuses {@link DockTrait} + {@link MoveToDockTask}.
 * Wall visuals/sounds are render-driven from {@link isOccupied}:
 * artmd SpecialAnim/Two (up) + Three/Four (down), AudioVisual
 * BunkerWallsUpSound / BunkerWallsDownSound.
 */
export type TankBunkerWallPhase = 'idle' | 'up' | 'down';

export class TankBunkerTrait {
  building: TankBunkerBuilding | undefined;
  bunkerDamageMultiplier: number;
  bunkerRofMultiplier: number;
  bunkerWeaponRangeBonus: number;
  /** Render-side wall anim phase; Vehicle linger uses `down` for sandwich. */
  wallPhase: TankBunkerWallPhase = 'idle';

  constructor(building: TankBunkerBuilding, combatDamage?: TankBunkerCombatDamage) {
    this.building = building;
    this.bunkerDamageMultiplier = combatDamage?.bunkerDamageMultiplier ?? 1;
    this.bunkerRofMultiplier = combatDamage?.bunkerRofMultiplier ?? 1;
    this.bunkerWeaponRangeBonus = combatDamage?.bunkerWeaponRangeBonus ?? 0;
  }

  setWallPhase(phase: TankBunkerWallPhase): void {
    this.wallPhase = phase;
  }

  syncCombatDamage(combatDamage: TankBunkerCombatDamage): void {
    this.bunkerDamageMultiplier = combatDamage.bunkerDamageMultiplier ?? 1;
    this.bunkerRofMultiplier = combatDamage.bunkerRofMultiplier ?? 1;
    this.bunkerWeaponRangeBonus = combatDamage.bunkerWeaponRangeBonus ?? 0;
  }

  isOccupied(): boolean {
    return !!this.building?.dockTrait?.hasDockedUnits();
  }

  getOccupant(): TankBunkerUnit | undefined {
    const units = this.building?.dockTrait?.getDockedUnits() ?? [];
    return units[0];
  }

  [NotifyDestroy.onDestroy](): void {
    this.releaseOccupant();
  }

  [NotifySell.onSell](): void {
    this.releaseOccupant();
  }

  dispose(): void {
    this.building = undefined;
  }

  private releaseOccupant(): void {
    const building = this.building;
    const dockTrait = building?.dockTrait;
    if (!dockTrait) return;
    for (const unit of dockTrait.getDockedUnits()) {
      dockTrait.undockUnit(unit);
    }
  }
}
