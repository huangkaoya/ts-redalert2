import type { Production } from '../player/production/Production';

type NativeProductionItem = Parameters<InstanceType<typeof Production>['getObjectCost']>[0];

interface EngineerBuilding {
  rules: NativeProductionItem & { capturable?: boolean };
  healthTrait: { getHitPoints(): number; maxHitPoints: number };
  isBuilding(): boolean;
}

interface EngineerHouse {
  production?: { getObjectCost(rules: NativeProductionItem, useNativePrice: boolean): number };
}

function atConditionRed(target: EngineerBuilding, conditionRed: number): boolean {
  return target.healthTrait.getHitPoints() <= target.healthTrait.maxHitPoints * conditionRed;
}

function costForHouse(target: EngineerBuilding, owner: EngineerHouse): number {
  return owner.production?.getObjectCost(target.rules, true) ?? target.rules.cost;
}

/** The cell walk uses the candidate's price before the evaluation uses the scanner's. */
export function stopsNativeEngineerCellWalk(target: EngineerBuilding, owner: EngineerHouse, conditionRed: number): boolean {
  return target.isBuilding() && atConditionRed(target, conditionRed) && costForHouse(target, owner) > 0;
}

export function nativeEngineerCandidate(
  target: EngineerBuilding, scanner: EngineerHouse, allied: boolean, conditionRed: number,
): boolean {
  if (!target.isBuilding() || !target.rules.capturable) return false;
  return !allied || (atConditionRed(target, conditionRed) && costForHouse(target, scanner) !== 0);
}
