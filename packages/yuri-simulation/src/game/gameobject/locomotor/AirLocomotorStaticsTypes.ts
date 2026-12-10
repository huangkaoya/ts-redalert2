/**
 * Shared contracts for Jumpjet/Winged static helpers (`tickStationary` / `tickCrash`).
 * Consumers (MoveTrait / CrashableTrait) satisfy these structurally — no castBridge.
 *
 * Callback params use wide `object` where needed so host `findObstacles(unit: MoveObject)`
 * remains assignable under strictFunctionTypes.
 */
import type { SpeedType } from '../../type/SpeedType';
import type { TileCollectionTile } from '../../map/TileCollection';
import type { ZoneType } from '../unit/ZoneType';
import type { StanceType } from '../infantry/StanceType';
import type { AirportBuilding } from '../trait/AirportBoundTrait';
import type { MoveToDockGame } from '../task/MoveToDockTaskTypes';

export type AirLocomotorTile = TileCollectionTile;

export interface AirLocomotorBridge {
  tileElevation: number;
}

export interface JumpjetStationaryGroundObject {
  art?: { height?: number };
  dockTrait?: { isDocked(unit: object): boolean };
  isBuilding(): boolean;
  isDestroyed?: boolean;
  isInfantry(): boolean;
  isOverlay(): boolean;
  rules?: { crate?: boolean };
  stance?: StanceType;
  tileElevation?: number;
}

/** Minimal unit surface for {@link JumpjetLocomotor.tickStationary}. */
export interface JumpjetStationaryUnit {
  direction: number;
  onBridge: boolean;
  tile: AirLocomotorTile;
  tileElevation: number;
  zone: ZoneType;
  position: {
    worldPosition: { y: number };
    moveByLeptons3(distance: { x: number; y: number; z: number }): void;
  };
  moveTrait: {
    handleElevationChange(elevation: number, game: JumpjetStationaryGame): void;
  };
  rules: {
    balloonHover: boolean;
    hoverAttack: boolean;
    jumpjetClimb: number;
    jumpjetHeight: number;
  };
  unitOrderTrait: { getCurrentTask(): { preventLanding?: boolean } | undefined };
}

/** Minimal game surface for {@link JumpjetLocomotor.tickStationary}. */
export interface JumpjetStationaryGame {
  crateGeneratorTrait: { pickupCrate(unit: object, crate: object, game: object): void };
  events: { dispatch(event: unknown): void };
  map: {
    getGroundObjectsOnTile(tile: AirLocomotorTile): JumpjetStationaryGroundObject[];
    getTileZone(tile: AirLocomotorTile): ZoneType;
    terrain: {
      findObstacles(
        node: { tile: AirLocomotorTile; onBridge: AirLocomotorBridge | undefined },
        unit: object,
      ): unknown[];
      getPassableSpeed(tile: AirLocomotorTile, speed: SpeedType, infantry: boolean, onBridge: boolean): number;
    };
    tileOccupation: {
      getBridgeOnTile(tile: AirLocomotorTile): AirLocomotorBridge | undefined;
      getGroundObjectsOnTile(tile: AirLocomotorTile): JumpjetStationaryGroundObject[];
    };
  };
}

/** Minimal unit surface for {@link JumpjetLocomotor.tickCrash}. */
export interface JumpjetCrashUnit {
  direction: number;
  rules: { jumpjetCrash: number };
}

export interface WingedCrashState {
  pitchDelta?: number;
  rollDelta?: number;
}

/** Minimal unit surface for {@link WingedLocomotor.tickCrash} — pitch/roll required (baseline `+=`). */
export interface WingedCrashUnit {
  moveTrait: { velocity: { x: number; y: number; z: number } };
  pitch: number;
  roll: number;
}

/**
 * Spawn-link / air-spawn parent when `getParent()` is truthy.
 * Baseline uses `tileElevation` and `airSpawnTrait.storeAircraft` without optional guards.
 */
export interface WingedLandParent {
  airSpawnTrait: { storeAircraft(unit: object, game: object): void };
  isUnit(): boolean;
  onBridge: boolean;
  tile: { z: number };
  tileElevation: number;
}

/** Minimal game surface for {@link WingedLocomotor.tickCrash}. */
export interface WingedCrashGame {
  generateRandomInt(minimum: number, maximum: number): number;
}

/** Unique with {@link AirportBuilding} — Winged tickStationary / MoveToDockTask. */
export type WingedStationaryAirport = AirportBuilding;

/** Minimal unit surface for {@link WingedLocomotor.tickStationary} (baseline hard fields). */
export interface WingedStationaryUnit {
  airportBoundTrait?: {
    findAvailableAirport(unit: { owner: object }): AirportBuilding | undefined;
    preferredAirport?: AirportBuilding;
  };
  crashableTrait: { crash(value: undefined): void };
  direction: number;
  moveTrait: {
    handleElevationChange(previousElevation: number, game: object): void;
  };
  onBridge: boolean;
  owner: object;
  position: {
    moveByLeptons3(distance: { x: number; y: number; z: number }): void;
    worldPosition: { y: number };
  };
  rules: {
    flightLevel?: number;
    landable: boolean;
    rot: number;
  };
  spawnLinkTrait?: { getParent(): WingedLandParent | undefined };
  tile: AirLocomotorTile;
  tileElevation: number;
  unitOrderTrait: {
    [notification: symbol]: ((unit: object, game: object) => void) | undefined;
    addTask(task: unknown): void;
    getCurrentTask(): { preventLanding?: boolean } | undefined;
  };
  zone: ZoneType;
}

/**
 * Game surface for {@link WingedLocomotor.tickStationary}.
 * Extends {@link MoveToDockGame} so `new MoveToDockTask(game, airport)` needs no bridge.
 */
export interface WingedStationaryGame extends MoveToDockGame {
  crateGeneratorTrait: { pickupCrate(unit: object, crate: object, game: object): void };
  events: { dispatch(event: unknown): void };
  map: MoveToDockGame['map'] & {
    getTileZone(tile: AirLocomotorTile): ZoneType;
    terrain: MoveToDockGame['map']['terrain'] & {
      findObstacles(
        node: { tile: AirLocomotorTile; onBridge: AirLocomotorBridge | undefined },
        unit: object,
      ): unknown[];
      getPassableSpeed(tile: AirLocomotorTile, speedType: SpeedType, isInfantry: boolean, onBridge: boolean): number;
    };
    tileOccupation: MoveToDockGame['map']['tileOccupation'] & {
      getBridgeOnTile(tile: AirLocomotorTile): AirLocomotorBridge | undefined;
      getGroundObjectsOnTile(tile: AirLocomotorTile): Array<{ isOverlay(): boolean; rules?: { crate?: boolean } }>;
    };
  };
  rules: { general: { flightLevel: number } };
}
