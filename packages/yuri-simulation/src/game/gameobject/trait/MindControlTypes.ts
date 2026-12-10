import type { BuildStatus } from '../BuildStatus';
import type { TankBunkerOccupant } from '../tankBunker';
import type { MapTilePosition } from '../../map/TileTypes';

export interface MindControlPlayer {
  defeated: boolean;
  isNeutral?: boolean;
  scenarioPlayerControl?: boolean;
}

export interface MindControlTargetFacts extends Pick<TankBunkerOccupant, 'isVehicle' | 'dockableTrait'> {
  owner: unknown;
  buildStatus?: BuildStatus;
  isBuilding(): boolean;
  isCrashing?: boolean;
  isDisposed?: boolean;
  isDestroyed?: boolean;
  isSpawned?: boolean;
  invulnerableTrait?: { isActive(): boolean };
  mindControllableTrait?: { isActive(): boolean };
  warpedOutTrait?: { isInvulnerable(): boolean };
}

export interface MindControllableObject {
  name: string;
  owner: MindControlPlayer;
  isDestroyed: boolean;
  limboData: unknown | undefined;
  isBuilding(): boolean;
  rules?: { needsEngineer?: boolean; mindClearedSound?: string };
  unitOrderTrait?: { resetForControlTransfer(): boolean };
  moveTrait?: { resetForLocomotorOverride(): void };
  attackTrait?: { resetAttackMission(object: MindControllableObject): void };
  position: { worldPosition: ThreeVector3Like };
  tile: MapTilePosition;
}

export interface MindControllableTraitLike {
  isActive(): boolean;
  controlBy(controller: MindController, game: MindControlGame): void;
  restore(game: MindControlGame): void;
}

export interface MindControlTarget extends MindControllableObject, Omit<MindControlTargetFacts, 'owner' | 'isDestroyed' | 'isDisposed'> {
  isDisposed: boolean;
  mindControllableTrait?: MindControllableTraitLike;
}

export interface MindController {
  name: string;
  owner: MindControlPlayer;
  buildStatus?: BuildStatus;
  poweredTrait?: { isPoweredOn(): boolean };
  mindControllerTrait: { cleanTarget(target: MindControllableObject): void };
  healthTrait?: {
    inflictDamage(damage: number, attacker: unknown, game: MindControlGame): void;
  };
}

export interface MindControlGame {
  changeObjectOwner(object: MindControllableObject, owner: MindControlPlayer): void;
  getCivilianPlayer(): MindControlPlayer;
  currentTick?: number;
  events?: { dispatch(event: unknown): unknown };
  scenarioTeamRuntime?: { releaseUnitForNewOwner(object: MindControllableObject, owner: MindControlPlayer): void };
  rules?: {
    combatDamage: {
      overloadCount: number[];
      overloadDamage: number[];
      overloadFrames: number[];
      mindControlAttackLineFrames?: number;
    };
  };
}
