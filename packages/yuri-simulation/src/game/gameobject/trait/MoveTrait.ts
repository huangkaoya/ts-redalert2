import { canCrushObject } from '../unit/Crushing';
import * as MoveTaskModule from '../task/move/MoveTask';
import { NotifyTick } from './interface/NotifyTick';
import { NotifyDestroy } from './interface/NotifyDestroy';
import { NotifyUnspawn } from './interface/NotifyUnspawn';
import { ZoneType, getZoneType } from '../unit/ZoneType';
import { InfDeathType } from '../infantry/InfDeathType';
import { ObjectTeleportEvent } from '../../event/ObjectTeleportEvent';
import { DeathType } from '../common/DeathType';
import { NotifyTeleport } from './interface/NotifyTeleport';
import { LocomotorType } from '../../type/LocomotorType';
import { JumpjetLocomotor } from '../locomotor/JumpjetLocomotor';
import { SpeedType } from '../../type/SpeedType';
import { WingedLocomotor } from '../locomotor/WingedLocomotor';
import type { WingedLandParent } from '../locomotor/AirLocomotorStaticsTypes';
import type { AirportBuilding } from './AirportBoundTrait';
import { StanceType } from '../infantry/StanceType';
import { NotifyTileChange as SharedNotifyTileChange } from '../../trait/interface/NotifyTileChange';
import { NotifyTileChange } from './interface/NotifyTileChange';
import { EnterTileEvent } from '../../event/EnterTileEvent';
import { Vector3 } from '../../math/Vector3';
import { NotifyElevationChange } from '../../trait/interface/NotifyElevationChange';
import type { Locomotor } from '../locomotor/Locomotor';
import type { TileCollectionTile } from '../../map/TileCollection';
import type { NativeHouseDifficultyProfile } from '../../ai/NativeHouseDifficulty';

export enum MoveState {
  Idle = 0,
  ReachedNextWaypoint = 1,
  PlanMove = 2,
  Moving = 3,
}

export enum MoveResult {
  Success = 0,
  Cancel = 1,
  CloseEnough = 2,
  Fail = 3,
}

export enum CollisionState {
  Waiting = 0,
  Resolved = 1,
}

export type MoveTile = TileCollectionTile;

export interface MovePathNode {
  tile: MoveTile;
  onBridge: MoveBridge | undefined;
}

export interface MoveBridge {
  isHighBridge(): boolean;
  tileElevation: number;
}

interface MoveTaskLike {
  children: MoveTaskLike[];
}

interface MoveObjectRules {
  omniCrusher?: boolean;
  movementZone?: number;
  omniCrushResistant?: boolean;
  deployedCrushable?: boolean;
  balloonHover: boolean;
  deployToLand?: boolean;
  crate: boolean;
  crushable: boolean;
  flightLevel?: number;
  hoverAttack: boolean;
  jumpjetClimb: number;
  jumpjetHeight: number;
  landable: boolean;
  locomotor: LocomotorType;
  rot: number;
  speed: number;
  speedType: SpeedType;
  wall: boolean;
}

export interface MoveTraitState {
  reservedPathNodes: MovePathNode[];
  /** `game` is wide so Jumpjet/Winged stationary contracts stay assignable (contravariance). */
  handleElevationChange(elevation: number, game: object): void;
}

/**
 * MoveTrait host — structurally satisfies {@link JumpjetStationaryUnit} /
 * {@link WingedStationaryUnit} for stationary ticks (no castBridge).
 * Tile/position match {@link TileCollectionTile} at runtime;
 * healthTrait includes optional getHitPoints so ParasiteHost units assign cleanly.
 */
/**
 * Loose parent duck on general MoveObject (SpawnLinkParent assignability).
 * Winged tickStationary narrows to {@link WingedLandParent} via {@link WingedTickStationaryUnit}.
 */
export interface MoveSpawnParent {
  airSpawnTrait?: { storeAircraft(unit: object, game: object): void };
  isUnit(): boolean;
  onBridge: boolean;
  tile: { z: number };
  tileElevation?: number;
}

export interface MoveObject {
  locomotorLiftTrait?: { isLifted(): boolean };
  airportBoundTrait?: {
    findAvailableAirport(unit: { owner: object }): AirportBuilding | undefined;
    preferredAirport?: AirportBuilding;
  };
  /** Producer arts vary (unknown / VehicleArt / {}); height read via optional duck. */
  art?: unknown;
  crashableTrait?: { crash(value: undefined): void };
  crateBonuses: { speed: number };
  deathType: DeathType;
  direction: number;
  dockTrait?: { isDocked(unit: object): boolean };
  healthTrait: { health: number; getHitPoints?(): number };
  infDeathType: InfDeathType;
  isDestroyed: boolean;
  isSpawned: boolean;
  deployerTrait?: { isDeployed(): boolean; setDeployed(deployed: boolean): void };
  crusher: boolean;
  moveTrait: MoveTraitState;
  onBridge: boolean;
  owner: object & { nativeHouseDifficulty?: NativeHouseDifficultyProfile };
  position: {
    desiredSubCell: number;
    subCell: number;
    tile: MoveTile;
    tileElevation: number;
    worldPosition: { x: number; y: number; z: number };
    moveByLeptons3(vector: { x: number; y: number; z: number }): void;
    computeSubCellOffset(subCell: number): ThreeVector2Like;
    getTileOffset(): ThreeVector2Like;
  };
  rules: MoveObjectRules;
  spawnLinkTrait?: { getParent(): MoveSpawnParent | undefined };
  spinVelocity: number;
  stance: StanceType;
  tile: MoveTile;
  tileElevation: number;
  traits: { filter(notification: unknown): unknown[]; add?(trait: unknown): void; getAll?(): unknown[]; dispose?(): void };
  turretTrait?: { desiredFacing: number };
  unitOrderTrait: {
    [notification: symbol]: ((unit: object, game: object) => void) | undefined;
    getCurrentTask(): (MoveTaskLike & { preventLanding?: boolean; landDeployment?: boolean; isCancelling?(): boolean }) | undefined;
    addTask(task: unknown): void;
    addTaskToFront?(task: unknown): void;
  };
  veteranTrait?: {
    getVeteranSpeedMultiplier?(): number;
    getVeteranDamageMultiplier?(): number;
    isElite?(): boolean;
    veteranLevel?: number;
    getVeteranSightMultiplier?(): number;
  };
  zone: ZoneType;
  rockFromCrushing?(crushedVehicle: boolean, crushedWall: boolean): void;
  isAircraft(): boolean;
  isBuilding(): boolean;
  isInfantry(): boolean;
  isOverlay(): boolean;
  isTechno(): boolean;
  isUnit(): boolean;
  isVehicle(): boolean;
  resetGuardModeToIdle?(): void;
  invulnerableTrait?: { isActive(): boolean };
  cachedTraits?: { tick: unknown[] };
  id?: number;
  isCrashing?: boolean;
  name?: string;
}

/**
 * Aircraft + Aircraft locomotor host for {@link WingedLocomotor.tickStationary}.
 * Extends MoveObject with baseline-required crashableTrait / land-parent surface.
 */
export interface WingedTickStationaryUnit extends Omit<MoveObject, 'crashableTrait' | 'spawnLinkTrait'> {
  crashableTrait: { crash(value: undefined): void };
  spawnLinkTrait?: { getParent(): WingedLandParent | undefined };
}

/** Same runtime gate as baseline MoveTrait → Winged tickStationary call. */
export function isWingedTickStationaryUnit(object: MoveObject): object is WingedTickStationaryUnit {
  return object.isAircraft() && object.rules.locomotor === LocomotorType.Aircraft;
}

export interface MoveTileOccupation {
  getBridgeOnTile(tile: MoveTile): MoveBridge | undefined;
  getGroundObjectsOnTile(tile: MoveTile): MoveObject[];
  occupyTileRange(tile: MoveTile, object: MoveObject): void;
  occupySingleTile(tile: MoveTile, object: MoveObject): void;
  unoccupyTileRange(tile: MoveTile, object: MoveObject): void;
  unoccupySingleTile(tile: MoveTile, object: MoveObject): void;
}

/** Construction-time host before `moveTrait` is assigned on the unit. */
export type MoveObjectInit = Omit<MoveObject, 'moveTrait'> & { moveTrait?: MoveTraitState };

interface MoveNotifier {
  [notification: symbol]: ((...args: unknown[]) => void) | undefined;
}

/**
 * Structurally satisfies {@link JumpjetStationaryGame} & {@link WingedStationaryGame}
 * (incl. MoveToDockGame) without intersecting map ground-object return types.
 */
export interface MoveGame {
  afterTick(callback: () => void): void;
  alliances: unknown;
  crateGeneratorTrait: { pickupCrate(object: object, crate: object, game: object): void };
  events: { dispatch(event: unknown): void };
  map: {
    getGroundObjectsOnTile(tile: MoveTile): MoveObject[];
    getTileZone(tile: MoveTile): ZoneType;
    mapBounds: { isWithinBounds(tile: MoveTile): boolean };
    technosByTile: { updateObject(object: MoveObject): void };
    terrain: {
      findObstacles(node: { tile: MoveTile; onBridge: MoveBridge | undefined }, unit: object): unknown[];
      getIslandIdMap(speedType: unknown, infantry: boolean): { get(tile: MoveTile, onBridge: boolean | undefined): unknown } | undefined;
      getPassableSpeed(tile: MoveTile, speedType: SpeedType, infantry: boolean, onBridge: boolean): number;
    };
    tileOccupation: MoveTileOccupation & {
      isTileOccupiedBy(tile: MoveTile, target: object): boolean;
    };
    tiles: { getByMapCoords(rx: number, ry: number): MoveTile | undefined };
  };
  rules: {
    general: { flightLevel: number };
    getLandRules(landType: number | undefined): { getSpeedModifier(speedType: SpeedType): number };
  };
  traits: { filter(notification: unknown): unknown[] };
  areFriendly(left: object, right: object): boolean;
  destroyObject(object: MoveObject, source: { player: unknown; obj: MoveObject }): void;
}

function containsMoveTask(task: MoveTaskLike): boolean {
  // Lazy read: MoveTask imports MoveTrait (cycle). Typed export makes instanceof work without never.
  return task instanceof MoveTaskModule.MoveTask || (!!task.children[0] && containsMoveTask(task.children[0]));
}

let __export_MoveTrait: typeof C;
class C {
  declare gameObject: MoveObject | undefined;
  declare tileOccupation: MoveTileOccupation;
  declare disabled: boolean;
  private powerDisabled = false;
  declare speedPenalty: number;
  declare velocity: Vector3;
  declare reservedPathNodes: MovePathNode[];
  declare moveState: MoveState;
  declare collisionState: CollisionState;
  declare locomotor: Locomotor<MoveObject, ThreeVector2Like, MovePathNode> | undefined;
  declare currentWaypoint: MovePathNode | undefined;
  declare lastTargetOffset: ThreeVector2Like | undefined;
  declare lastVelocity: Vector3 | undefined;
  declare lastMoveResult: MoveResult | undefined;
  declare lastTeleportTick: number;

  get baseSpeed(): number {
    const gameObject = this.gameObject!;
    const profile = gameObject.owner?.nativeHouseDifficulty;
    const veteranSpeed = gameObject.veteranTrait?.getVeteranSpeedMultiplier() ?? 1;
    const crateSpeed = gameObject.crateBonuses.speed;
    const rawSpeed = gameObject.rules.speed;
    let baseSpeed = rawSpeed * veteranSpeed * crateSpeed;
    if (profile) {
      const category = gameObject.isInfantry() ? 0 : gameObject.isAircraft() ? 2 : 1;
      // Foot::GetCurrentSpeed folds the HouseType and crate multipliers at
      // once, then truncates again after the FASTER rank multiplier.
      baseSpeed = Math.trunc(Math.trunc(rawSpeed * profile.categorySpeed[category] * crateSpeed) * veteranSpeed);
    }
    return baseSpeed *
      (gameObject.isVehicle() && gameObject.healthTrait.health <= 50 && gameObject.rules.locomotor !== LocomotorType.Hover ? 0.75 : 1) *
      (1 - this.speedPenalty);
  }

  constructor(gameObject: MoveObjectInit, tileOccupation: MoveTileOccupation) {
    ((this.gameObject = gameObject as MoveObject),
      (this.tileOccupation = tileOccupation),
      (this.disabled = false),
      (this.speedPenalty = 0),
      (this.velocity = new Vector3()),
      (this.reservedPathNodes = []),
      (this.moveState = MoveState.Idle),
      (this.collisionState = CollisionState.Resolved));
  }

  isDisabled(): boolean {
    return this.disabled || this.powerDisabled || !!this.gameObject?.locomotorLiftTrait?.isLifted() || !!(this.gameObject?.rules.deployToLand && this.gameObject.deployerTrait?.isDeployed());
  }
  setDisabled(disabled: boolean): void { this.disabled = disabled; }
  setPowerDisabled(disabled: boolean): void { this.powerDisabled = disabled; }
  isMoving(): boolean { return this.moveState === MoveState.Moving; }
  isIdle(): boolean { return this.moveState === MoveState.Idle; }
  isWaiting(): boolean { return this.collisionState === CollisionState.Waiting; }

  [NotifyTick.onTick](object: MoveObject, game: MoveGame): void {
    if (object.locomotorLiftTrait?.isLifted()) return;
    let task: MoveTaskLike | undefined;
    (this.moveState !== MoveState.Idle &&
      this.collisionState === CollisionState.Resolved &&
      (((task = object.unitOrderTrait.getCurrentTask()) && containsMoveTask(task)) ||
        (this.velocity.set(0, 0, 0),
        (this.moveState = MoveState.Idle),
        (this.locomotor = undefined),
        !task &&
          !((object as MoveObject & { attackTrait?: { currentTarget?: unknown } }).attackTrait?.currentTarget) &&
          object.isVehicle() &&
          object.turretTrait &&
          (object.turretTrait.desiredFacing = object.direction))),
      this.moveState === MoveState.Idle &&
        (object.rules.locomotor === LocomotorType.Jumpjet
          ? JumpjetLocomotor.tickStationary(object, game)
          : isWingedTickStationaryUnit(object) && WingedLocomotor.tickStationary(object, game)));
  }

  [NotifyDestroy.onDestroy](_object: MoveObject, _game: MoveGame): void { this.unreservePathNodes(); }
  [NotifyUnspawn.onUnspawn](): void { this.unreservePathNodes(); }

  teleportUnitToTile(tile: MoveTile, bridge: MoveBridge | undefined, isChronoshift: boolean, preserveMovement: boolean, game: MoveGame): void {
    const object = this.gameObject!;
    const previousTile = object.tile;
    ((object.traits.filter(NotifyTeleport) as MoveNotifier[]).forEach((trait) => {
      trait[NotifyTeleport.onBeforeTeleport]!(object, game, isChronoshift, preserveMovement);
    }),
      (object.position.tileElevation = object.tileElevation),
      (object.position.tile = tile),
      (object.position.subCell = object.position.desiredSubCell),
      this.handleTileChange(previousTile, bridge, true, game, true),
      preserveMovement ||
        (this.unreservePathNodes(),
        (this.speedPenalty = 0),
        this.velocity.set(0, 0, 0),
        (this.moveState = MoveState.Idle),
        (this.collisionState = CollisionState.Resolved),
        (this.locomotor = undefined),
        (this.currentWaypoint = undefined),
        (this.lastTargetOffset = undefined),
        (this.lastVelocity = undefined),
        (this.lastMoveResult = MoveResult.Cancel),
        object.isVehicle() && ((object.spinVelocity = 0), object.turretTrait && (object.turretTrait.desiredFacing = object.direction))),
      (this.lastTeleportTick = (game as MoveGame & { currentTick: number }).currentTick),
      game.events.dispatch(new ObjectTeleportEvent(object, isChronoshift, previousTile)));
  }

  handleTileChange(previousTile: MoveTile, bridge: MoveBridge | undefined, isTeleport: boolean, game: MoveGame, forceZoneUpdate = false): void {
    const object = this.gameObject!;
    if (
      (game.map.tileOccupation.unoccupyTileRange(previousTile, object),
      game.map.tileOccupation.occupyTileRange(object.tile, object),
      game.map.technosByTile.updateObject(object),
      object.zone !== ZoneType.Air)
    ) {
      let previousBridge = object.onBridge ? game.map.tileOccupation.getBridgeOnTile(previousTile) : undefined;
      const previousLandType = object.onBridge ? previousTile.onBridgeLandType : previousTile.landType;
      const landType = bridge ? object.tile.onBridgeLandType : object.tile.landType;
      (previousLandType !== landType &&
        (0 < game.rules.getLandRules(landType).getSpeedModifier(object.rules.speedType) || object.rules.speedType === SpeedType.Amphibious || forceZoneUpdate) &&
        (object.zone = getZoneType(landType!)),
        bridge !== previousBridge &&
          ((object.position.tileElevation += -(previousBridge?.tileElevation ?? 0) + (bridge?.tileElevation ?? 0)), (object.onBridge = !!bridge)));
      let reservedIndex = object.moveTrait.reservedPathNodes.findIndex((node) => node.tile === object.tile);
      if (reservedIndex !== -1) object.moveTrait.reservedPathNodes.splice(reservedIndex, 1);
      let crushedVehicle = false;
      let crushedWall = false;
      if (object.crusher || object.rules.omniCrusher) {
        for (const candidate of game.map.getGroundObjectsOnTile(object.tile)) {
          if (candidate === object || !candidate.isSpawned || candidate.isDestroyed) continue;
          // Path reservations share the occupancy index with physical occupants.
          if (candidate.isUnit() && (candidate.tile !== object.tile || candidate.onBridge !== object.onBridge)) continue;
          if (object.onBridge && candidate.isOverlay() && candidate.rules.wall) continue;
          if (!canCrushObject(object, candidate) || (candidate.isInfantry() && candidate.stance === StanceType.Paradrop)) continue;
          if (candidate.isTechno() && !isTeleport && game.areFriendly(object, candidate)) continue;
          if (candidate.isInfantry()) candidate.infDeathType = InfDeathType.None;
          crushedVehicle ||= candidate.isVehicle();
          crushedWall ||= candidate.isOverlay() && candidate.rules.wall;
          candidate.deathType = DeathType.Crush;
          game.destroyObject(candidate, { player: object.owner, obj: object });
        }
        if (!isTeleport && (crushedVehicle || crushedWall)) object.rockFromCrushing?.(crushedVehicle, crushedWall);
      }
      const crate = !object.onBridge
        ? game.map.tileOccupation.getGroundObjectsOnTile(object.tile).find((candidate) => candidate.isOverlay() && candidate.rules.crate)
        : undefined;
      crate && game.crateGeneratorTrait.pickupCrate(object, crate, game);
    }
    ((game.traits.filter(SharedNotifyTileChange) as MoveNotifier[]).forEach((trait) => {
      trait[SharedNotifyTileChange.onTileChange]!(object, game, previousTile, forceZoneUpdate);
    }),
      (object.traits.filter(NotifyTileChange) as MoveNotifier[]).forEach((trait) => {
        trait[NotifyTileChange.onTileChange]!(object, game, previousTile, forceZoneUpdate);
      }),
      game.events.dispatch(new EnterTileEvent(object.tile, object)));
  }

  handleElevationChange(previousElevation: number, game: MoveGame): void {
    (game.traits.filter(NotifyElevationChange) as MoveNotifier[]).forEach((trait) => {
      trait[NotifyElevationChange.onElevationChange]!(this.gameObject!, game, previousElevation);
    });
  }

  resetForLocomotorOverride(): void {
    this.unreservePathNodes();
    this.velocity.set(0, 0, 0);
    this.moveState = MoveState.Idle;
    this.collisionState = CollisionState.Resolved;
    this.locomotor = undefined;
    this.currentWaypoint = undefined;
    this.lastTargetOffset = undefined;
    this.lastVelocity = undefined;
    this.lastMoveResult = MoveResult.Cancel;
  }

  unreservePathNodes(): void {
    (this.reservedPathNodes.forEach((node) => {
      node.tile !== this.gameObject!.tile && this.tileOccupation.unoccupySingleTile(node.tile, this.gameObject!);
    }),
      (this.reservedPathNodes.length = 0));
  }

  dispose(): void { this.gameObject = undefined; }
}
__export_MoveTrait = C;
export { __export_MoveTrait as MoveTrait };
