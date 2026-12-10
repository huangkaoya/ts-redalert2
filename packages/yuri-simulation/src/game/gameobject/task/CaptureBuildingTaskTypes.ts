import type { MapTilePosition, MapTilePosition3d } from '../../map/TileTypes';
import type { WarheadGame, WarheadTarget, WarheadTargetReference } from '../../Warhead';
import type { WarheadRulesInstance } from '../../rules/WarheadRules';
import type {
  EnterBuildingGame,
  EnterBuildingTarget,
  EnterBuildingUnit,
} from './EnterBuildingTaskTypes';

export interface CaptureOwner {
  buildingsCaptured: number;
  isNeutral: boolean;
}

/**
 * Capture engineer: enter-building unit ∩ {@link WarheadTarget} (passed to warhead attacker info).
 */
export type CaptureEngineer = EnterBuildingUnit &
  WarheadTarget & {
    owner: CaptureOwner;
    rules: WarheadTarget['rules'] & { engineer: boolean };
  };

export interface CaptureBuildingTarget extends EnterBuildingTarget {
  buildStatus: number;
  healthTrait: {
    getHitPoints(): number;
    health: number;
    maxHitPoints: number;
  };
  isDestroyed: boolean;
  owner: CaptureOwner;
  position: { worldPosition: ThreeVector3Like };
  rules: { capturable: boolean; needsEngineer: boolean };
  secureProgressTrait?: {
    isActiveFrom(owner: CaptureOwner): boolean;
    start(target: CaptureBuildingTarget, owner: CaptureOwner): boolean;
  };
  tile: MapTilePosition3d;
}

interface CaptureBuildingGameOps {
  areFriendly(engineer: CaptureEngineer, target: CaptureBuildingTarget): boolean;
  changeObjectOwner(target: CaptureBuildingTarget, owner: CaptureOwner): void;
  createTarget(target: CaptureBuildingTarget, tile: MapTilePosition): WarheadTargetReference;
  gameOpts: {
    delayedOils: boolean;
    destroyableBridges: boolean;
    instantCapture: boolean;
    multiEngineer: boolean;
  };
  rules: WarheadGame['rules'] & {
    general: {
      engineerAlwaysCaptureTech: boolean;
      engineerCaptureDelay: number;
      engineerCaptureLevel: number;
      engineerDamage: number;
    };
    getWarhead(warheadId: string): WarheadRulesInstance;
  };
  unspawnObject(engineer: CaptureEngineer): void;
}

/**
 * Unique capture game contract: enter-building map facet ∩ {@link WarheadGame} ∩ capture ops.
 * Uses type intersection (not interface extends) so `map` from both facets can merge.
 */
export type CaptureBuildingGame = EnterBuildingGame<CaptureBuildingTarget> &
  WarheadGame &
  CaptureBuildingGameOps;
