import { BuildStatus } from '../../BuildStatus';

export interface MiningDockRules {
  name?: string;
  refinery: boolean;
}

export interface MiningDockBuilding {
  rules: MiningDockRules;
  isSpawned?: boolean;
  isDestroyed?: boolean;
  buildStatus?: BuildStatus;
  warpedOutTrait?: { isActive(): boolean };
}

export function isReadyMiningDock(building: MiningDockBuilding, allowedDocks?: readonly string[]): boolean {
  return building.rules.refinery &&
    (!allowedDocks?.length || allowedDocks.includes(building.rules.name ?? '')) &&
    building.isSpawned !== false && building.isDestroyed !== true &&
    (building.buildStatus === undefined || building.buildStatus === BuildStatus.Ready) &&
    !building.warpedOutTrait?.isActive();
}
