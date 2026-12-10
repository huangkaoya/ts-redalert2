interface AirstrikeCandidate {
  isBuilding(): boolean;
  rules: { canC4?: boolean; resourceDestination?: boolean; resourceGatherer?: boolean };
}

/** Vanilla WhatWeaponShouldIUse, 0x006F3477–0x006F3527. */
export function canDesignateAirstrike(target: AirstrikeCandidate | undefined): boolean {
  return !!target?.isBuilding() && !!target.rules.canC4 &&
    !(target.rules.resourceDestination && target.rules.resourceGatherer);
}
