import { VeteranLevel } from '../gameobject/unit/VeteranLevel';

/** Infantry rules used to pick a YR garrison (occupy) weapon name. */
export interface YuriOccupyInfantryRules {
  occupyWeapon: string | undefined;
  eliteOccupyWeapon: string | undefined;
  primary: string | undefined;
  elitePrimary?: string;
}

export interface YuriOccupyInfantry {
  rules: YuriOccupyInfantryRules;
  veteranLevel: VeteranLevel;
  experienceRank?: VeteranLevel;
  primaryWeapon?: { name: string };
}

/**
 * YR occupy-fire weapon name for one garrisoned infantry.
 * GetWeapon(0) supplies the fallback at the same rank as the occupy slot.
 */
export function resolveYuriOccupyWeaponName(
  occupant: YuriOccupyInfantry,
): string | undefined {
  if ((occupant.experienceRank ?? occupant.veteranLevel) === VeteranLevel.Elite) {
    const activeElitePrimary = occupant.veteranLevel === VeteranLevel.Elite ? occupant.primaryWeapon?.name : undefined;
    return occupant.rules.eliteOccupyWeapon ?? activeElitePrimary ??
      occupant.rules.elitePrimary ?? occupant.rules.primary;
  }
  return occupant.rules.occupyWeapon ?? occupant.primaryWeapon?.name ?? occupant.rules.primary;
}

/** True when a building may fire via YR occupy logic (not RA2 side slots). */
export function buildingAllowsYuriOccupyFire(rules: {
  canBeOccupied: boolean;
  canOccupyFire: boolean;
}): boolean {
  return rules.canBeOccupied && rules.canOccupyFire;
}
