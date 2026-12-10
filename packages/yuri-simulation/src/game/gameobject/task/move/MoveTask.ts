import { canCrushConcreteWalls, canCrushObject } from '../../unit/Crushing';
import * as __dep0 from '../system/Task';
import * as __dep1 from '../../Infantry';
import * as __dep2 from '../../../type/MovementZone';
import * as __dep3 from '../../../../util/array';
import * as __dep4 from '../../../type/SpeedType';
import * as __dep5 from '../../trait/MoveTrait';
import * as __dep6 from '../system/WaitTicksTask';
import * as __dep7 from './MoveAsideTask';
import * as __dep8 from '../../unit/MovePositionHelper';
import * as __dep9 from '../../../map/tileFinder/RadialTileFinder';
import * as __dep10 from '../../unit/RangeHelper';
import * as __dep11 from '../../../../util/Logger';
import * as __dep12 from '../../../Coords';
import * as __dep13 from '../system/TaskStatus';
import * as __dep14 from '../../unit/ZoneType';
import * as __dep15 from '../../locomotor/LocomotorFactory';
import * as __dep16 from '../../../map/tileFinder/RandomTileFinder';
import * as __dep17 from '../../../event/ObjectTeleportEvent';
import * as __dep18 from '../../trait/interface/NotifyTeleport';
import * as __dep19 from '../../../type/PowerupType';
import * as __dep20 from '../ScatterTask';
import * as __dep21 from '../../unit/VeteranAbility';
import * as __dep22 from '../../../math/Vector2';
import * as __dep23 from '../../../type/LocomotorType';
import type { Locomotor } from '../../locomotor/Locomotor';
import type { MoveBridge, MoveObject as MoveTraitObject, MovePathNode, MoveTile } from '../../trait/MoveTrait';
import type { Task } from '../system/Task';
import type { DirectionalTileCollection } from '../../../map/tileFinder/DirectionalTileFinder';
import type { MapTilePosition } from '../../../map/TileTypes';
import type { NativePathGeometry, NativePathThreat } from '../../../map/NativeThreatPath';
import type {
  FactoryExitLane,
  MoveTaskBuildingGame,
  MoveTaskConstructorGame as MoveTaskConstructorGameFacade,
  MoveTaskDestination,
  MoveTaskGame as MoveTaskGameFacade,
  MoveTaskMethodTile,
  MoveTaskMethodUnit,
} from './MoveTaskTypes';
import { WaitTicksTask } from '../system/WaitTicksTask';
import { MoveAsideTask, type MoveAsideGame } from './MoveAsideTask';
import { ScatterTask } from '../ScatterTask';
import type { ScatterTaskGame } from '../../unit/ScatterPositionTypes';
import {
  LocomotorFactory,
  type LocomotorFactoryGame,
  type LocomotorFactoryObject,
} from '../../locomotor/LocomotorFactory';
import type { GeneralMissileRules } from '../../../rules/GeneralRules';
import type { ZoneType } from '../../unit/ZoneType';
import { LocomotorType } from '../../../type/LocomotorType';
import { HoverLocomotor } from '../../locomotor/HoverLocomotor';
let __export_MoveTask;
var i: typeof __dep0,
  n: typeof __dep1,
  v: typeof __dep2,
  b: typeof __dep3,
  S: typeof __dep4,
  w: typeof __dep5,
  E: typeof __dep6,
  C: typeof __dep7,
  c: typeof __dep8,
  h: typeof __dep9,
  s: typeof __dep10,
  a: typeof __dep11,
  x: typeof __dep12,
  r: typeof __dep13,
  O: typeof __dep14,
  o: typeof __dep15,
  u: typeof __dep16,
  A: typeof __dep17,
  M: typeof __dep18,
  R: typeof __dep19,
  P: typeof __dep20,
  I: typeof __dep21,
  k: typeof __dep22,
  d: typeof __dep23,
  B: number,
  N: number,
  j: number,
  L: number,
  l;
(function (e) {
  i = e;
})(__dep0);
(function (e) {
  n = e;
})(__dep1);
(function (e) {
  v = e;
})(__dep2);
(function (e) {
  b = e;
})(__dep3);
(function (e) {
  S = e;
})(__dep4);
(function (e) {
  w = e;
})(__dep5);
(function (e) {
  E = e;
})(__dep6);
(function (e) {
  C = e;
})(__dep7);
(function (e) {
  c = e;
})(__dep8);
(function (e) {
  h = e;
})(__dep9);
(function (e) {
  s = e;
})(__dep10);
(function (e) {
  a = e;
})(__dep11);
(function (e) {
  x = e;
})(__dep12);
(function (e) {
  r = e;
})(__dep13);
(function (e) {
  O = e;
})(__dep14);
(function (e) {
  o = e;
})(__dep15);
(function (e) {
  u = e;
})(__dep16);
(function (e) {
  A = e;
})(__dep17);
(function (e) {
  M = e;
})(__dep18);
(function (e) {
  R = e;
})(__dep19);
(function (e) {
  P = e;
})(__dep20);
(function (e) {
  I = e;
})(__dep21);
(function (e) {
  k = e;
})(__dep22);
(function (e) {
  d = e;
})(__dep23);
type MoveTaskTile = MoveTile & {
  dx: number;
  dy: number;
  onBridgeLandType?: unknown;
};

interface MoveTaskBridge extends MoveBridge {
  isDestroyed?: boolean;
}

type MoveTaskPathNode = Omit<MovePathNode, 'onBridge' | 'tile'> & {
  onBridge: MoveTaskBridge | undefined;
  tile: MoveTaskTile;
};

type MoveTaskRules = MoveTraitObject['rules'] &
  LocomotorFactoryObject['rules'] & {
    balloonHover: boolean;
    crate: boolean;
    crushable: boolean;
    dock: string[];
    hoverAttack: boolean;
    isARock?: boolean;
    gate: boolean;
    locomotor: LocomotorType;
    movementZone: number;
    naval?: boolean;
    spawned: boolean;
    tooBigToFitUnderBridge: boolean;
    weaponsFactory?: boolean;
    getOccupiedSubCells(theaterType: unknown): number[];
  };

interface MoveTaskVelocity extends ThreeVector3Like {
  clone(): MoveTaskVelocity;
  length(): number;
  set(x: number, y: number, z: number): this;
}

interface MoveTaskLocomotor extends Locomotor<MoveTaskUnit, ThreeVector2Like, MoveTaskPathNode> {
  onNewWaypoint(
    gameObject: MoveTaskUnit,
    waypoint: ThreeVector2Like,
    destination?: ThreeVector2Like,
  ): Task<MoveTaskUnit>[] | undefined;
  tick(
    gameObject: MoveTaskUnit,
    waypoint: ThreeVector2Like,
    destination: ThreeVector2Like,
    cancel?: boolean,
    allowOutsidePlayableArea?: boolean,
  ): { distance: MoveTaskVelocity; done: boolean; isTeleport?: boolean };
}

interface MoveTaskPlayer {
  sharedDetectDisguiseTrait?: { has(unit: MoveTaskUnit): boolean };
}

type MoveTaskTrait = MoveTraitObject['moveTrait'] & {
  collisionState: number;
  currentWaypoint: MoveTaskPathNode | undefined;
  handleElevationChange(previousElevation: number, game: MoveTaskGame): void;
  handleTileChange(
    previousTile: MoveTaskTile,
    bridge: MoveTaskBridge | undefined,
    isTeleport: boolean,
    game: MoveTaskGame,
    forceZoneUpdate?: boolean,
  ): void;
  isDisabled(): boolean;
  lastMoveResult: number | undefined;
  lastTargetOffset: ThreeVector2Like | undefined;
  lastTeleportTick: number;
  lastVelocity: MoveTaskVelocity | undefined;
  locomotor: MoveTaskLocomotor;
  moveState: number;
  reservedPathNodes: MoveTaskPathNode[];
  resetForLocomotorOverride(): void;
  unreservePathNodes(): void;
  velocity: MoveTaskVelocity;
}

interface MoveTaskWeapon {
  name: string;
  rules: { limboLaunch: boolean };
  warhead: { rules: { mindControl: boolean; parasite: boolean } };
}

interface MoveTaskUnit
  extends LocomotorFactoryObject,
    Omit<MoveTraitObject, 'airportBoundTrait' | 'moveTrait' | 'owner' | 'position' | 'rules' | 'tile' | 'unitOrderTrait' | 'veteranTrait'> {
  armedTrait?: { deathWeapon?: { name: string } };
  attackTrait?: {
    createAttackTask(
      game: MoveTaskGame,
      target: MoveTaskUnit,
      tile: MoveTaskTile,
      weapon: MoveTaskWeapon,
      options: { holdGround: boolean; passive: boolean },
    ): Task<MoveTaskUnit>;
    isDisabled(): boolean;
    isIdle(): boolean;
    selectWeaponVersus(
      source: MoveTaskUnit,
      target: MoveTaskUnit,
      game: MoveTaskGame,
      forceFire: boolean,
      passive: boolean,
    ): MoveTaskWeapon | undefined;
  };
  airportBoundTrait?: unknown;
  gateTrait?: {
    isPassable(): boolean;
    requestOpen(currentTick: number): void;
  };
  dockTrait?: {
    getAllDockTiles(): Iterable<MoveTaskTile>;
    hasReservedDockForUnit(unit: MoveTaskUnit): boolean;
    isDocked(unit: MoveTaskUnit): boolean;
  };
  disguiseTrait?: { hasTerrainDisguise(): boolean };
  getFoundation(): { height: number; width: number };
  id: number;
  isDestroyed: boolean;
  name: string;
  isBuilding(): boolean;
  isSpawned: boolean;
  isTerrain(): boolean;
  missileSpawnTrait?: unknown;
  moveTrait: MoveTaskTrait;
  owner: MoveTaskPlayer;
  position: MoveTraitObject['position'] & {
    desiredSubCell: number;
    moveByLeptons(x: number, z: number, allowOutOfBounds?: boolean): void;
    moveByLeptons3(distance: ThreeVector3Like, allowOutOfBounds?: boolean): void;
    subCell: number;
  };
  rules: MoveTaskRules;
  tile: MoveTaskTile;
  type: number;
  traits: {
    filter(notification: unknown): Array<{
      [M.NotifyTeleport.onBeforeTeleport](
        object: MoveTaskUnit,
        game: MoveTaskGame,
        isChronoshift: boolean,
        preserveMovement: boolean,
      ): void;
    }>;
  };
  unitOrderTrait: {
    addTask(task: unknown): void;
    getCurrentTask(): { isCancelling(): boolean } | undefined;
    hasTasks(): boolean;
  };
  veteranTrait?: {
    getVeteranSpeedMultiplier(): number;
    hasVeteranAbility(ability: number): boolean;
  };
}

interface MoveTaskObstacle {
  obj: MoveTaskUnit;
  static: boolean;
}

interface MoveTaskMap {
  clampWithinBounds(tile: MoveTaskTile): MoveTaskTile;
  getGroundObjectsOnTile(tile: MoveTaskTile): MoveTaskUnit[];
  getObjectsOnTile(tile: MoveTaskTile): MoveTaskUnit[];
  getTheaterType(): unknown;
  getTileZone(tile: MoveTaskTile): ZoneType;
  getNativeMovementZones?(): NativePathGeometry | undefined;
  isWithinBounds(tile: MoveTaskTile): boolean;
  isWithinHardBounds(position: ThreeVector3Like): boolean;
  mapBounds: { isWithinBounds(tile: MoveTaskTile): boolean };
  terrain: {
    computePath(
      speedType: number,
      infantry: boolean,
      fromTile: MoveTaskTile,
      fromBridge: boolean,
      toTile: MoveTaskTile,
      toBridge: boolean,
      options: {
        allowOutsidePlayableArea?: boolean;
        bestEffort: boolean;
        crushWalls?: boolean;
        excludeTiles?: (node: MoveTaskPathNode) => boolean;
        ignoredBlockers?: MoveTaskUnit[];
        maxExpandedNodes?: number;
        threatCost?: NativePathThreat;
        nativePath?: { geometry: NativePathGeometry; movementZone: number; mover?: object };
      },
    ): MoveTaskPathNode[];
    findObstacles(
      node: {
        tile: MoveTaskTile | MapTilePosition;
        onBridge?: MoveTaskBridge | { tileElevation?: number; isHighBridge?(): boolean } | boolean;
      },
      unit: object,
    ): MoveTaskObstacle[];
    getIslandIdMap(
      speedType: number,
      infantry: boolean,
      crushWalls?: boolean,
      allowOutsidePlayableArea?: boolean,
    ): { get(tile: MoveTaskTile, onBridge: boolean): number | undefined } | undefined;
    getPassableSpeed(
      tile: MoveTaskTile,
      speedType: number,
      infantry: boolean,
      onBridge: boolean,
      ignoredBlockers?: MoveTaskUnit[],
      ignoreOccupants?: boolean,
      forceLandSpeed?: number,
      crushWalls?: boolean,
      allowOutsidePlayableArea?: boolean,
    ): number;
  };
  tileOccupation: {
    calculateTilesForGameObject(
      tile: MoveTaskTile | MapTilePosition,
      object: { tile: MapTilePosition },
    ): MoveTaskTile[];
    getBridgeOnTile(tile: MoveTaskTile): MoveTaskBridge | undefined;
    getGroundObjectsOnTile(tile: MoveTaskTile): MoveTaskUnit[];
    isTileOccupiedBy(tile: MoveTaskTile | MapTilePosition, target: unknown): boolean;
    occupySingleTile(tile: MoveTaskTile, unit: MoveTaskUnit): void;
  };
  tiles: DirectionalTileCollection<MoveTaskTile>;
}

interface MoveTaskGame extends LocomotorFactoryGame, MoveAsideGame, ScatterTaskGame {
  alliances: { haveSharedIntel(left: MoveTaskPlayer, right: MoveTaskPlayer): boolean };
  areFriendly(left: MoveTaskUnit, right: MoveTaskUnit): boolean;
  crateGeneratorTrait: {
    peekInsideCrate(crate: MoveTaskUnit): number;
    pickupCrate(unit: object, crate: object, game: object): void;
  };
  currentTick: number;
  destroyObject(object: object): void;
  generateRandomInt(min: number, max: number): number;
  getAllPlayers?(): Array<{ getOwnedObjects(includeLimbo?: boolean): unknown[] }>;
  events: { dispatch(event: unknown): void };
  map: MoveTaskMap;
  scenarioTeamRuntime?: { getNativePathThreat(unit: object): NativePathThreat | undefined };
  rules: {
    general: {
      chronoTrigger: boolean;
      chronoRangeMinimum: number;
      chronoMinimumDelay: number;
      chronoDistanceFactor: number;
      flightLevel: number;
      getMissileRules(name: string): GeneralMissileRules;
      hover: ConstructorParameters<typeof HoverLocomotor>[0];
    };
  };
}

/**
 * Constructor-facing game: rich runtime MoveTaskGame, or the shared facades used by
 * MoveInside / MoveOutside / MoveNextTo / enter-* callers.
 */
type MoveTaskConstructorGame =
  | MoveTaskGame
  | MoveTaskConstructorGameFacade;

interface MoveTaskTargetLike {
  tile: MapTilePosition;
}

interface MoveTaskOptions {
  allowOutOfBoundsTarget?: boolean;
  allowOutsidePlayableArea?: boolean;
  onEnterPlayableArea?: (from: MapTilePosition, to: MapTilePosition) => void;
  closeEnoughTiles?: number;
  /** Accept a partial path only when the footprint is inside the caller's arrival region. */
  closeEnoughLocation?: (position: { x: number; y: number; z: number }, tile: MapTilePosition) => boolean;
  factoryExitLane?: FactoryExitLane<MoveTaskUnit>;
  forceMove?: boolean;
  forceWaitOnPathBlocked?: boolean;
  ignoredBlockers?: MoveTaskUnit[];
  maxExpandedPathNodes?: number;
  pathFinderIgnoredBlockers?: MoveTaskUnit[];
  stopOnBlocker?: MoveTaskUnit;
  strictCloseEnough?: boolean;
  targetOffset?: ThreeVector2Like;
}

/** Constructor options allow shared MoveTaskTarget / MoveWeaponObject ducks as blockers. */
type MoveTaskConstructorOptions = Omit<
  MoveTaskOptions,
  'factoryExitLane' | 'ignoredBlockers' | 'pathFinderIgnoredBlockers' | 'stopOnBlocker'
> & {
  factoryExitLane?: FactoryExitLane<MoveTaskTargetLike>;
  ignoredBlockers?: Array<MoveTaskUnit | MoveTaskTargetLike>;
  pathFinderIgnoredBlockers?: Array<MoveTaskUnit | MoveTaskTargetLike>;
  stopOnBlocker?: MoveTaskUnit | MoveTaskTargetLike;
};

interface MoveTaskGroundPathPlan {
  blockedPathNodes: MoveTaskBlockedPathNode[];
  ignoredBlockers: MoveTaskUnit[];
  path: MoveTaskPathNode[];
}

interface MoveTaskBlockedPathNode {
  node: MoveTaskPathNode;
  obj: MoveTaskUnit;
}

interface MoveTaskTargetChange {
  onlyIfPathExists: boolean;
  tile: MoveTaskTile;
  toBridge: boolean;
}

interface MoveTaskTargetLinesConfig {
  isRecalc?: boolean;
  pathNodes: MoveTaskPathNode[];
}

interface MoveTaskLogger {
  debug(message: string): void;
}
((B = 1.5),
  (N = 200),
  (j = 40),
  (L = 5),
  (l = class l extends i.Task<MoveTaskUnit> {
    declare game: MoveTaskGame;
    declare targetTile: MoveTaskTile;
    declare toBridge: boolean;
    declare options: MoveTaskOptions | undefined;
    declare logger: MoveTaskLogger;
    declare destinationLeptons: ThreeVector2Like;
    declare currentWaypointLeptons: ThreeVector2Like;
    declare needsPathUpdate: boolean;
    declare allObstaclesAreBlockers: boolean;
    declare blockedPathNodes: MoveTaskBlockedPathNode[];
    declare unreachableTargets: Array<Pick<MoveTaskTargetChange, 'tile' | 'toBridge'>>;
    declare pushTried: boolean;
    declare cancelProcessed: boolean;
    declare cancelRepositionPending: boolean;
    declare targetLinesConfig: MoveTaskTargetLinesConfig;
    declare targetOffset: ThreeVector2Like;
    declare path: MoveTaskPathNode[];
    declare groundPathPlan: MoveTaskGroundPathPlan | undefined;
    declare inPlanningForTicks: number | undefined;
    declare targetChangeRequested: MoveTaskTargetChange | undefined;
    private stopAtCommittedWaypoint = false;

    constructor(e: MoveTaskConstructorGame, t: MoveTaskDestination, i: boolean, r?: MoveTaskConstructorOptions) {
      super();
      (
        // Call-site facades (MoveTaskTypes / enter-*) are satisfied by the real Game at runtime.
        (this.game = e as MoveTaskGame),
        // Destination is typed as MapTilePosition at the boundary; runtime tiles are full MoveTaskTile.
        (this.targetTile = t as MoveTaskTile),
        (this.toBridge = i),
        (this.options = r as MoveTaskOptions | undefined),
        (this.preventOpportunityFire = !1),
        (this.logger = a.AppLogger.get('move')),
        (this.destinationLeptons = new k.Vector2()),
        (this.currentWaypointLeptons = new k.Vector2()),
        (this.needsPathUpdate = !1),
        (this.allObstaclesAreBlockers = !1),
        (this.blockedPathNodes = []),
        (this.unreachableTargets = []),
        (this.pushTried = !1),
        (this.cancelProcessed = !1),
        (this.cancelRepositionPending = !1),
        (this.targetLinesConfig = {
          pathNodes: [],
        }));
    }
    duplicate(): l {
      return new l(this.game, this.targetTile, this.toBridge, this.options);
    }
    private findObstacles(
      node: Parameters<MoveTaskMap['terrain']['findObstacles']>[0],
      unit: MoveTaskUnit,
    ): MoveTaskObstacle[] {
      return this.game.map.terrain.findObstacles(node, unit).filter((obstacle) => {
        const gate = obstacle.obj;
        if (!(gate.isBuilding() && gate.rules.gate && this.game.areFriendly(gate, unit))) return true;
        if (!gate.gateTrait) return true;
        if (gate.gateTrait.isPassable()) return false;
        // Closed friendly gates remain conditionally pathable so a long route
        // can be planned through them, but only raise once the unit approaches.
        const nearby = Math.max(Math.abs(gate.tile.rx - unit.tile.rx), Math.abs(gate.tile.ry - unit.tile.ry)) <= 3;
        if (!nearby) return false;
        gate.gateTrait.requestOpen(this.game.currentTick);
        return !gate.gateTrait.isPassable();
      });
    }
    private findFriendlyGates(unit: MoveTaskUnit): MoveTaskUnit[] {
      const players = this.game.getAllPlayers?.();
      if (!players) return [];
      const gates = new Set<MoveTaskUnit>();
      for (const player of players) {
        for (const candidate of player.getOwnedObjects(true)) {
          const gate = candidate as Partial<MoveTaskUnit>;
          if (
            gate !== unit && gate.isSpawned === true && gate.isDestroyed !== true &&
            gate.isBuilding?.() === true && gate.rules?.gate === true && gate.gateTrait &&
            this.game.areFriendly(gate as MoveTaskUnit, unit)
          ) gates.add(gate as MoveTaskUnit);
        }
      }
      return [...gates];
    }
    setForceMove(e: boolean): void {
      e
        ? (this.options ?? (this.options = {}), (this.options.forceMove = !0))
        : this.options?.forceMove && (this.options.forceMove = void 0);
    }
    /** Overload: subclass ducks ({@link MoveTaskMethodUnit}) accepted at the boundary. */
    onStart(e: MoveTaskUnit): void;
    onStart(e: MoveTaskMethodUnit): void;
    onStart(e: any): void {
      if (e.moveTrait.currentWaypoint) throw new Error('Nested move tasks are not supported');
      (void 0 === e.moveTrait.locomotor &&
        (e.moveTrait.locomotor = new LocomotorFactory(this.game).create(e) as MoveTaskLocomotor),
        e.moveTrait.lastTargetOffset
          ? (this.targetOffset = e.moveTrait.lastTargetOffset)
          : (this.targetOffset = this.computeTargetOffset(e)),
        e.moveTrait.lastVelocity && (e.moveTrait.velocity = e.moveTrait.lastVelocity),
        (this.options?.factoryExitLane || !this.path) &&
          (this.groundPathPlan && !this.options?.factoryExitLane
            ? (this.groundPathPlan.path[this.groundPathPlan.path.length - 1].tile === e.tile
                ? (this.path = this.applyGroundPathPlan(this.groundPathPlan))
                : this.computePath(e, e.moveTrait.locomotor),
              (this.groundPathPlan = void 0))
            : this.computePath(e, e.moveTrait.locomotor),
          (this.targetLinesConfig.isRecalc = !1)),
        this.updateDestination(this.path, this.targetOffset),
        (e.moveTrait.moveState = w.MoveState.ReachedNextWaypoint),
        (e.moveTrait.lastMoveResult = void 0),
        (e.moveTrait.lastTargetOffset = void 0),
        (e.moveTrait.lastVelocity = void 0));
    }
    computeTargetOffset(e: MoveTaskUnit): ThreeVector2Like {
      return (
        this.options?.targetOffset ?? (e.isInfantry() ? e.position.getTileOffset() : e.position.computeSubCellOffset(0))
      );
    }
    computePath(e: MoveTaskUnit, t: MoveTaskLocomotor, i = false): boolean {
      let r: MoveTaskPathNode[];
      if (this.options?.allowOutOfBoundsTarget || this.options?.allowOutsidePlayableArea || this.game.map.mapBounds.isWithinBounds(this.targetTile)) {
        if (this.options?.factoryExitLane) r = this.computeFactoryExitPath(e, this.options.factoryExitLane);
        else if (e.rules.movementZone === v.MovementZone.Fly) r = this.computeAirPath(e);
        else if (t.ignoresTerrain) r = this.computeDirectJumpPath(e);
        else {
          var s = this.computeGroundPath(e);
          if (i && !s.path.length) return !1;
          r = this.applyGroundPathPlan(s);
        }
      } else r = [];
      return (
        e.rules.movementZone === v.MovementZone.Fly
          ? ((this.targetLinesConfig.pathNodes = r.map(({ tile: e, onBridge: t }) => ({
              tile: e,
              onBridge: t,
            }))),
            r.length &&
              (this.targetLinesConfig.pathNodes[0].onBridge = this.toBridge
                ? this.game.map.tileOccupation.getBridgeOnTile(this.targetTile)
                : void 0))
          : (this.targetLinesConfig.pathNodes = r),
        (this.path = r),
        !0
      );
    }
    private computeFactoryExitPath(unit: MoveTaskUnit, lane: FactoryExitLane<MoveTaskUnit>): MoveTaskPathNode[] {
      const startIndex = lane.tiles.indexOf(unit.tile);
      if (startIndex < 0 || unit.onBridge || lane.tiles.at(-1) !== this.targetTile) return [];
      return lane.tiles.slice(startIndex).reverse().map(tile => ({ tile: tile as MoveTaskTile, onBridge: undefined }));
    }
    private isFactoryExitWaypointClear(unit: MoveTaskUnit, node: MoveTaskPathNode, lane: FactoryExitLane<MoveTaskUnit>): boolean {
      if (node.onBridge || !lane.tiles.includes(node.tile)) return false;
      const map = this.game.map;
      const factory = lane.factory;
      const ignoreFactory = map.tileOccupation.isTileOccupiedBy(node.tile, factory);
      return map.terrain.getPassableSpeed(node.tile, unit.rules.speedType, unit.isInfantry(), false,
        ignoreFactory ? [factory] : undefined) > 0 &&
        !this.findObstacles(node, unit).some(obstacle => !ignoreFactory || obstacle.obj !== factory);
    }
    private waitForFactoryExit(unit: MoveTaskUnit): false {
      unit.moveTrait.velocity.set(0, 0, 0);
      unit.moveTrait.collisionState = w.CollisionState.Waiting;
      return false;
    }
    computeAirPath(e: MoveTaskUnit): MoveTaskPathNode[] {
      return [
        {
          tile: this.targetTile,
          onBridge: void 0,
        },
        {
          tile: e.tile,
          onBridge: void 0,
        },
      ];
    }
    computeDirectJumpPath(t: MoveTaskUnit): MoveTaskPathNode[] {
      let i = this.game.map;
      var e = t.onBridge ? i.tileOccupation.getBridgeOnTile(t.tile) : void 0;
      let r = this.targetTile,
        s = this.toBridge ? i.tileOccupation.getBridgeOnTile(this.targetTile) : void 0,
        a = this.options?.ignoredBlockers;
      var n = new h.RadialTileFinder(
        i.tiles,
        i.mapBounds,
        r,
        {
          width: 1,
          height: 1,
        },
        0,
        5,
        (e) =>
          0 < i.terrain.getPassableSpeed(e, t.rules.speedType, t.isInfantry(), !!e.onBridgeLandType, a,
            false, undefined, false, this.options?.allowOutsidePlayableArea) &&
          !this.findObstacles(
              {
                tile: e,
                onBridge: !!e.onBridgeLandType,
              },
              t,
            )
            .find((e) => !a?.includes(e.obj)),
        !this.options?.allowOutsidePlayableArea,
      ).getNextTile();
      return n
        ? (n !== r && ((r = n), (s = i.tileOccupation.getBridgeOnTile(r))),
          [
            {
              tile: r,
              onBridge: s,
            },
            {
              tile: t.tile,
              onBridge: e,
            },
          ])
        : [];
    }
    private getThreatPathOptions(unit: MoveTaskUnit) {
      const threatCost = this.game.scenarioTeamRuntime?.getNativePathThreat(unit);
      const geometry = threatCost && this.game.map.getNativeMovementZones?.();
      return { threatCost, nativePath: geometry ? { geometry, movementZone: unit.rules.movementZone, mover: unit } : undefined };
    }

    computeGroundPath(t: MoveTaskUnit): MoveTaskGroundPathPlan {
      let startTile = t.tile;
      let startBridge = t.onBridge ? this.game.map.tileOccupation.getBridgeOnTile(startTile) : void 0;
      t.moveTrait.moveState === w.MoveState.Moving &&
        t.moveTrait.currentWaypoint &&
        ((startTile = t.moveTrait.currentWaypoint.tile), (startBridge = t.moveTrait.currentWaypoint.onBridge));
      const plan: MoveTaskGroundPathPlan = {
        path: [],
        ignoredBlockers: [],
        blockedPathNodes: [],
      };
      const building = this.game.map.getObjectsOnTile(startTile).find((object) => object.isBuilding());
      if (building && !(building.rules.weaponsFactory && !building.rules.naval) &&
        !this.game.map.terrain.getPassableSpeed(startTile, t.rules.speedType, t.isInfantry(), false,
        undefined, false, undefined, false, this.options?.allowOutsidePlayableArea)) {
        const buildingWasIgnored = this.options?.ignoredBlockers?.includes(building);
        if ((buildingWasIgnored || plan.ignoredBlockers.push(building), !buildingWasIgnored && building.dockTrait)) {
          const dockTiles = new Set(building.dockTrait!.getAllDockTiles());
          const foundationTiles = this.game.map.tileOccupation.calculateTilesForGameObject(
            building.tile,
            building,
          );
          foundationTiles.filter((tile) => !dockTiles.has(tile)).forEach((tile) =>
            plan.blockedPathNodes.push({
              node: {
                tile,
                onBridge: void 0,
              },
              obj: building,
            }),
          );
        }
      }
      const disguisedUnit = this.game.map
        .getGroundObjectsOnTile(this.targetTile)
        .find(
          (object) =>
            (object.isInfantry() || object.isVehicle()) &&
            object.disguiseTrait?.hasTerrainDisguise() &&
            !(this.game.alliances.haveSharedIntel(t.owner, object.owner) || object.owner.sharedDetectDisguiseTrait?.has(t)),
        );
      disguisedUnit &&
        plan.blockedPathNodes.push({
          node: {
            tile: this.targetTile,
            onBridge: this.toBridge ? this.game.map.tileOccupation.getBridgeOnTile(this.targetTile) : void 0,
          },
          obj: disguisedUnit,
        });
      const ignoredBlockers = [...new Set([...(this.options?.ignoredBlockers ?? []), ...plan.ignoredBlockers])];
      // A friendly gate is conditionally traversable: pathfinding must be able
      // to route through its footprint while runtime collision keeps the unit
      // waiting until the opening animation has fully completed.
      const pathFinderIgnoredBlockers = [
        ...ignoredBlockers,
        ...(this.options?.pathFinderIgnoredBlockers ?? []),
        ...this.findFriendlyGates(t),
      ];
      const blockedPathNodes = [...this.blockedPathNodes, ...plan.blockedPathNodes];
      const path = this.game.map.terrain.computePath(
        t.rules.speedType,
        t.isInfantry(),
        startTile,
        !!startBridge,
        this.targetTile,
        this.toBridge,
        {
          allowOutsidePlayableArea: this.options?.allowOutsidePlayableArea,
          maxExpandedNodes: this.allObstaclesAreBlockers
            ? Math.min(300, this.options?.maxExpandedPathNodes ?? Number.POSITIVE_INFINITY)
            : this.options?.maxExpandedPathNodes,
          bestEffort: !!this.options?.closeEnoughLocation || !this.options?.strictCloseEnough,
          crushWalls: canCrushConcreteWalls(t),
          ...this.getThreatPathOptions(t),
          ignoredBlockers: [...new Set(pathFinderIgnoredBlockers)],
          excludeTiles:
            this.allObstaclesAreBlockers || blockedPathNodes.length
              ? (node) => this.nodeIsBlockedForPathfinding(node, t, ignoredBlockers, blockedPathNodes)
              : void 0,
        },
      );
      return ((plan.path = path), plan);
    }
    nodeIsBlockedForPathfinding(
      t: MoveTaskPathNode,
      e: MoveTaskUnit,
      i: MoveTaskUnit[] | undefined,
      r: MoveTaskBlockedPathNode[],
    ): boolean {
      return this.allObstaclesAreBlockers
        ? !!this.findObstacles(t, e).find((e) => !i?.includes(e.obj))
        : !!r.find(({ node: e }) => e.tile === t.tile && e.onBridge === t.onBridge);
    }
    applyGroundPathPlan(e: MoveTaskGroundPathPlan): MoveTaskPathNode[] {
      var t;
      return (
        (this.blockedPathNodes = this.blockedPathNodes.filter((e) => e.obj.isSpawned && e.node.tile === e.obj.tile)),
        e.ignoredBlockers.length &&
          (this.options ?? (this.options = {}),
          (t = this.options).ignoredBlockers ?? (t.ignoredBlockers = []),
          this.options.ignoredBlockers!.push(...e.ignoredBlockers)),
        this.blockedPathNodes.push(...e.blockedPathNodes),
        e.path
      );
    }
    updateDestination(e: MoveTaskPathNode[], t: ThreeVector2Like): void {
      var i = e.length ? e[0].tile : this.targetTile;
      this.destinationLeptons.set(i.rx * x.Coords.LEPTONS_PER_TILE, i.ry * x.Coords.LEPTONS_PER_TILE).add(t);
    }
    canStopAtTile(t: MoveTaskUnit, i: MoveTaskTile, r: boolean): boolean;
    canStopAtTile(t: MoveTaskMethodUnit, i: MoveTaskMethodTile, r: boolean): boolean;
    canStopAtTile(t: any, i: any, r: boolean): boolean {
      if (t.zone === O.ZoneType.Air) {
        if (
          (!t.isAircraft() || !t.airportBoundTrait) &&
          !t.rules.spawned &&
          (!this.options?.forceMove || !t.rules.balloonHover || t.rules.hoverAttack) &&
          (!this.game.map.terrain.getPassableSpeed(i, S.SpeedType.Amphibious, false, r,
            undefined, false, undefined, false, this.options?.allowOutsidePlayableArea) ||
            this.game.map
              .getObjectsOnTile(i)
              .filter(
                (e) =>
                  (e.isBuilding() &&
                    !e.isDestroyed &&
                    !e.dockTrait?.hasReservedDockForUnit(t) &&
                    !t.rules.dock.includes(e.name)) ||
                  (e.isUnit() && e.tile === i && e.moveTrait.moveState !== w.MoveState.Moving && e !== t),
              ).length)
        )
          return !1;
      } else if (t.isInfantry()) {
        let e = this.game.map
          .getGroundObjectsOnTile(i)
          .filter(
            (e) =>
              e.isInfantry() &&
              e.tile === i &&
              e.onBridge === r &&
              e.moveTrait.moveState !== w.MoveState.Moving &&
              e !== t,
          );
        if (2 < e.length || e.find((e) => e.position.subCell === t.position.subCell)) return !1;
      }
      return (
        !(
          t.zone !== O.ZoneType.Air &&
          t.rules.tooBigToFitUnderBridge &&
          !r &&
          i.onBridgeLandType &&
          this.game.map.tileOccupation.getBridgeOnTile(i)?.isHighBridge()
        ) &&
        !(
          !this.isCancelling() &&
          this.options?.strictCloseEnough &&
          void 0 !== this.options?.closeEnoughTiles &&
          !this.isCloseEnoughToDest(t, i, this.options.closeEnoughTiles)
        )
      );
    }
    isCloseEnoughToDest(e: MoveTaskUnit, t: MoveTaskTile, i: number | undefined): boolean {
      const acceptsLocation = this.options?.closeEnoughLocation;
      if (acceptsLocation) {
        if (t === e.tile) return acceptsLocation(e.position.worldPosition, t);
        const relativeElevation = e.tileElevation - (e.onBridge ? 4 : 0);
        return acceptsLocation({
          x: t.rx * x.Coords.LEPTONS_PER_TILE + this.targetOffset.x,
          y: x.Coords.tileHeightToWorld(t.z + relativeElevation),
          z: t.ry * x.Coords.LEPTONS_PER_TILE + this.targetOffset.y,
        }, t);
      }
      if (void 0 === i) return !0;
      let r = new s.RangeHelper(this.game.map.tileOccupation);
      return !(r.tileDistance(this.targetTile, t) > i);
    }
    hasReachedDestination(_e: MoveTaskUnit): boolean;
    hasReachedDestination(_e: MoveTaskMethodUnit): boolean;
    hasReachedDestination(_e: any): boolean {
      return !this.path.length;
    }
    updateTarget(e: MoveTaskTile | MoveTaskMethodTile, t: boolean, i = false): void {
      ((this.needsPathUpdate = !0),
        (this.targetChangeRequested = {
          tile: e as MoveTaskTile,
          toBridge: t,
          onlyIfPathExists: i,
        }));
    }

    finishCommittedMoveOnControlTransfer(unit: MoveTaskUnit): boolean {
      const { currentWaypoint, moveState } = unit.moveTrait;
      if (moveState !== w.MoveState.Moving || !currentWaypoint || this.children.length || unit.zone === O.ZoneType.Air) return false;
      if (unit.rules.locomotor === LocomotorType.Chrono) return false;
      const waypointIndex = this.path.indexOf(currentWaypoint);
      if (waypointIndex < 0) return false;

      // Native Stop_Moving keeps the committed track but discards the destination and remaining path.
      this.cancel();
      this.stopAtCommittedWaypoint = true;
      this.preventOpportunityFire = true;
      this.needsPathUpdate = false;
      this.targetChangeRequested = undefined;
      this.cancelRepositionPending = false;
      this.path.splice(0, waypointIndex);
      this.targetTile = currentWaypoint.tile;
      this.toBridge = !!currentWaypoint.onBridge;
      this.destinationLeptons.set(this.currentWaypointLeptons.x, this.currentWaypointLeptons.y);
      this.targetLinesConfig.pathNodes = [];
      return true;
    }
    onEnd(e: MoveTaskUnit): void;
    onEnd(e: MoveTaskMethodUnit): void;
    onEnd(e: any): void {
      if (this.stopAtCommittedWaypoint) {
        e.moveTrait.resetForLocomotorOverride();
        return;
      }
      ((e.moveTrait.collisionState = w.CollisionState.Resolved),
        (e.moveTrait.currentWaypoint = void 0),
        this.targetOffset.equals(this.computeTargetOffset(e)) || (e.moveTrait.lastTargetOffset = this.targetOffset));
    }
    forceCancel(e: MoveTaskUnit): boolean;
    forceCancel(e: MoveTaskMethodUnit): boolean;
    forceCancel(e: any): boolean {
      return (
        !(!this.cancellable || this.children.some((e) => !e.cancellable)) &&
        (this.options?.allowOutOfBoundsTarget || this.options?.allowOutsidePlayableArea || this.game.map.isWithinBounds(e.tile)) &&
        ((this.status !== r.TaskStatus.Running && this.status !== r.TaskStatus.Cancelling) ||
          (e.moveTrait.unreservePathNodes(),
          (e.moveTrait.lastMoveResult = w.MoveResult.Cancel),
          this.onEnd(e),
          (e.moveTrait.lastTargetOffset = this.targetOffset),
          (e.moveTrait.lastVelocity = e.moveTrait.velocity.clone())),
        (this.status = r.TaskStatus.Cancelled),
        !0)
      );
    }
    onTick(s: MoveTaskUnit): boolean;
    onTick(s: MoveTaskMethodUnit): boolean;
    onTick(s: any): boolean {
      if (s.moveTrait.isDisabled() && s.moveTrait.moveState === w.MoveState.ReachedNextWaypoint)
        return !!this.isCancelling() && ((s.moveTrait.lastMoveResult = w.MoveResult.Cancel), !0);
      this.needsPathUpdate &&
        (s.moveTrait.moveState === w.MoveState.PlanMove &&
          ((this.inPlanningForTicks = void 0),
          (s.moveTrait.currentWaypoint = void 0),
          (s.moveTrait.collisionState = w.CollisionState.Resolved),
          (s.moveTrait.moveState = w.MoveState.ReachedNextWaypoint),
          s.moveTrait.velocity.set(0, 0, 0)),
        (() => {
          const previousTargetTile = this.targetTile;
          const previousTargetBridge = this.toBridge;
          this.targetChangeRequested &&
            ((this.targetTile = this.targetChangeRequested.tile), (this.toBridge = this.targetChangeRequested.toBridge));
          this.computePath(s, s.moveTrait.locomotor, this.targetChangeRequested?.onlyIfPathExists)
            ? (this.path.length ||
                this.unreachableTargets.push({
                  tile: this.targetTile,
                  toBridge: this.toBridge,
                }),
              this.updateDestination(this.path, this.targetOffset),
              (this.allObstaclesAreBlockers = !1))
            : ((this.targetTile = previousTargetTile),
              (this.toBridge = previousTargetBridge),
              (this.targetLinesConfig.pathNodes = [...this.targetLinesConfig.pathNodes]));
          ((this.targetLinesConfig.isRecalc = !this.targetChangeRequested),
            (this.targetChangeRequested = void 0),
            (this.needsPathUpdate = !1));
        })());
      const map = this.game.map;
      const factoryExitLane = this.options?.factoryExitLane;
      if (s.moveTrait.moveState === w.MoveState.ReachedNextWaypoint) {
        s.moveTrait.unreservePathNodes();
        const waypointIndex = this.path.findIndex((node) => node === s.moveTrait.currentWaypoint);
        if (
          (-1 !== waypointIndex ? this.path.splice(waypointIndex) : this.path.pop(),
          (s.moveTrait.currentWaypoint = void 0),
          this.isCancelling() ? !this.cancelProcessed : this.hasReachedDestination(s))
        ) {
          if (factoryExitLane && s.tile !== this.targetTile && !this.isCancelling()) {
            // A scripted relocation can remove the unit from its lane entirely.
            s.moveTrait.lastMoveResult = w.MoveResult.Fail;
            return true;
          }
          const mustRelocate = !this.isCancelling() && !this.isCloseEnoughToDest(s, s.tile, this.options?.closeEnoughTiles);
          if (!mustRelocate && this.canStopAtTile(s, s.tile, s.onBridge))
            return (
              (s.moveTrait.lastMoveResult = this.isCancelling() ? w.MoveResult.Cancel : w.MoveResult.Success),
              !0
            );
          if (factoryExitLane) {
            if (!this.isCancelling()) return this.waitForFactoryExit(s);
            s.moveTrait.lastMoveResult = w.MoveResult.Cancel;
            return true;
          }
          {
            if (this.unreachableTargets.length > L)
              return ((s.moveTrait.lastMoveResult = w.MoveResult.Fail), this.log(s, 'bail_max_unreachable_dest'), !0);
            let relocationStartTile = s.tile;
            let relocationStartBridge = s.onBridge ? map.tileOccupation.getBridgeOnTile(relocationStartTile) : void 0;
            mustRelocate &&
              ((relocationStartTile = this.targetTile),
              (relocationStartBridge = this.toBridge ? map.tileOccupation.getBridgeOnTile(relocationStartTile) : void 0));
            const relocationTile = this.findRelocationTile(relocationStartTile, relocationStartBridge, s);
            if (!relocationTile)
              return (
                (s.moveTrait.lastMoveResult = mustRelocate ? w.MoveResult.Fail : w.MoveResult.CloseEnough),
                this.log(s, 'bail_no_free_dest'),
                !0
              );
            const relocationBridge = !relocationStartBridge || relocationStartBridge.isHighBridge()
              ? map.tileOccupation.getBridgeOnTile(relocationTile)
              : void 0;
            return (
              this.updateTarget(relocationTile, !!relocationBridge),
              this.isCancelling() && ((this.cancelProcessed = !0), (this.cancelRepositionPending = !0)),
              !1
            );
          }
        }
        if (this.cancelProcessed && !this.path.length) return ((s.moveTrait.lastMoveResult = w.MoveResult.Cancel), !0);
        ((this.cancelProcessed = !1), (s.moveTrait.moveState = w.MoveState.PlanMove));
        const locomotor = s.moveTrait.locomotor;
        const nextWaypoint = locomotor.selectNextWaypoint
          ? locomotor.selectNextWaypoint(s, this.path)
          : this.path[this.path.length - 1];
        ((s.moveTrait.currentWaypoint = nextWaypoint),
          this.currentWaypointLeptons
            .set(nextWaypoint!.tile.rx, nextWaypoint!.tile.ry)
            .multiplyScalar(x.Coords.LEPTONS_PER_TILE)
            .add(this.targetOffset));
        const childTasks = locomotor.onNewWaypoint(s, this.currentWaypointLeptons, this.destinationLeptons);
        if (childTasks) return (this.children.push(...childTasks), !1);
      }
      if (s.moveTrait.moveState === w.MoveState.PlanMove) {
        if (this.isCancelling() && !this.cancelRepositionPending)
          return (
            (s.moveTrait.currentWaypoint = void 0),
            (s.moveTrait.moveState = w.MoveState.ReachedNextWaypoint),
            this.onTick(s)
          );
        if (!factoryExitLane &&
          ((this.inPlanningForTicks = void 0 === this.inPlanningForTicks ? 0 : this.inPlanningForTicks + 1),
          this.inPlanningForTicks > N)
        )
          return (
            (this.needsPathUpdate = !0),
            (this.allObstaclesAreBlockers = !0),
            s.moveTrait.velocity.set(0, 0, 0),
            this.log(s, 'repath_plan_timeout'),
            !1
          );
        if (factoryExitLane || (s.rules.movementZone !== v.MovementZone.Fly && !s.moveTrait.locomotor.ignoresTerrain)) {
          const pathNodes = this.path.slice(this.path.indexOf(s.moveTrait.currentWaypoint!)).reverse();
          const movingSpeed = s.moveTrait.velocity.length();
          const crushWalls = canCrushConcreteWalls(s);
          for (const pathNode of pathNodes) pathNode.onBridge?.isDestroyed && (pathNode.onBridge = void 0);
          for (const pathNode of pathNodes) {
            if (factoryExitLane) {
              if (!this.isFactoryExitWaypointClear(s, pathNode, factoryExitLane)) return this.waitForFactoryExit(s);
              continue;
            }
            if (
              !map.terrain.getPassableSpeed(
                pathNode.tile,
                s.rules.speedType,
                s.isInfantry(),
                !!pathNode.onBridge,
                this.options?.ignoredBlockers,
                false,
                undefined,
                crushWalls,
                this.options?.allowOutsidePlayableArea,
              )
            )
              return this.options?.stopOnBlocker &&
                this.findObstacles(pathNode, s).some((obstacle) => obstacle.obj === this.options!.stopOnBlocker)
                ? ((s.moveTrait.lastMoveResult = w.MoveResult.CloseEnough), !0)
                : ((this.needsPathUpdate = !0),
                  (s.moveTrait.currentWaypoint = void 0),
                  (s.moveTrait.moveState = w.MoveState.ReachedNextWaypoint),
                  this.onTick(s));
            if (!pathNode.onBridge) {
              let crate = map.getGroundObjectsOnTile(pathNode.tile).find((object) => object.isOverlay() && object.rules.crate);
              if (crate && this.game.crateGeneratorTrait.peekInsideCrate(crate) === R.PowerupType.Unit) {
                this.game.crateGeneratorTrait.pickupCrate(s, crate, this.game);
                crate = this.game.map.getGroundObjectsOnTile(pathNode.tile).find((object) => object.isUnit() && !object.onBridge);
                if (crate)
                  return (
                    (this.needsPathUpdate = !0),
                    this.blockedPathNodes.push({ node: pathNode, obj: crate }),
                    (s.moveTrait.currentWaypoint = void 0),
                    (s.moveTrait.moveState = w.MoveState.ReachedNextWaypoint),
                    this.onTick(s)
                  );
              }
            }
            for (const obstacle of this
              .findObstacles(pathNode, s)
              .filter((candidate) => !this.options?.ignoredBlockers?.includes(candidate.obj))) {
              if (obstacle.static)
                return (
                  (this.needsPathUpdate = !0),
                  (s.moveTrait.currentWaypoint = void 0),
                  (s.moveTrait.moveState = w.MoveState.ReachedNextWaypoint),
                  this.onTick(s)
                );
              if (
                ([S.SpeedType.Track, S.SpeedType.Hover].includes(s.rules.speedType) ||
                  (crushWalls && obstacle.obj.isOverlay() && obstacle.obj.rules.wall)) &&
                canCrushObject(s, obstacle.obj) &&
                (!obstacle.obj.isUnit() || obstacle.obj.onBridge === !!pathNode.onBridge) &&
                (!obstacle.obj.isTechno() || !this.game.areFriendly(s, obstacle.obj))
              ) continue;
              if (obstacle.obj.rules.crushable && !obstacle.obj.isTechno())
                return (
                  (this.needsPathUpdate = !0),
                  (s.moveTrait.currentWaypoint = void 0),
                  (s.moveTrait.moveState = w.MoveState.ReachedNextWaypoint),
                  this.onTick(s)
                );
              if (obstacle.obj.isTerrain()) {
                if (!s.isInfantry()) throw new Error(`Obstacle ${obstacle.obj.name} should be a blocker for non infantry`);
                const freeSubCell = this.findFreeSubCell(s, pathNode);
                return (
                  void 0 !== freeSubCell
                    ? this.relocateToSubCell(s, freeSubCell)
                    : ((this.needsPathUpdate = !0),
                      this.blockedPathNodes.push({ node: pathNode, obj: obstacle.obj }),
                      (s.moveTrait.currentWaypoint = void 0),
                      (s.moveTrait.moveState = w.MoveState.ReachedNextWaypoint)),
                  this.onTick(s)
                );
              }
              if (!obstacle.obj.isTechno()) throw new Error('Unexpected obstacle of type ' + obstacle.obj.type);
              const blocker = obstacle.obj;
              if (
                blocker.isBuilding() && blocker.rules.gate && blocker.gateTrait &&
                this.game.areFriendly(blocker, s) && !blocker.gateTrait.isPassable()
              ) {
                blocker.gateTrait.requestOpen(this.game.currentTick);
                this.children.push(new WaitTicksTask(1));
                s.moveTrait.velocity.set(0, 0, 0);
                s.moveTrait.collisionState = w.CollisionState.Waiting;
                return !1;
              }
              let blockerSpeed = blocker.isUnit() ? blocker.moveTrait.velocity.length() : 0;
              if (
                !blocker.isAircraft() ||
                blocker.zone !== O.ZoneType.Ground ||
                !this.options?.ignoredBlockers?.some((object) => object.isBuilding() && object.dockTrait?.isDocked(blocker))
              ) {
                if (
                  1 === pathNodes.length &&
                  blocker.isUnit() &&
                  blockerSpeed &&
                  movingSpeed &&
                  movingSpeed <= blockerSpeed &&
                  s.direction === blocker.direction &&
                  blocker.tile === pathNode.tile &&
                  blocker.moveTrait.currentWaypoint?.tile !== pathNode.tile
                )
                  break;
                if (
                  blocker.isBuilding() ||
                  blocker.moveTrait.moveState === w.MoveState.Idle ||
                  blocker.moveTrait.collisionState !== w.CollisionState.Resolved
                ) {
                  if (
                    !movingSpeed &&
                    s.moveTrait.collisionState !== w.CollisionState.Resolved &&
                    blocker.isUnit() &&
                    blocker.moveTrait.collisionState !== w.CollisionState.Resolved
                  )
                    return (
                      this.inPlanningForTicks + 1 > N &&
                        ((this.needsPathUpdate = !0),
                        (this.allObstaclesAreBlockers = !0),
                        this.log(s, 'repath_waited_too_long_blocker ' + blocker.id),
                        s.moveTrait.velocity.set(0, 0, 0)),
                      !1
                    );
                  if (blocker.isInfantry() && s.isInfantry() && blocker.moveTrait.collisionState === w.CollisionState.Resolved) {
                    const freeSubCell = this.findFreeSubCell(s, pathNode);
                    if (void 0 !== freeSubCell) return (this.relocateToSubCell(s, freeSubCell), this.onTick(s));
                  }
                  const lastFreePathIndex = b.findIndexReverse(
                    this.path.slice(0, this.path.indexOf(pathNode)),
                    (node) =>
                      !this.findObstacles(node, s).filter((candidate) => !this.options?.ignoredBlockers?.includes(candidate.obj))
                        .length,
                  );
                  if (-1 === lastFreePathIndex) {
                    if (
                      this.canStopAtTile(s, s.tile, s.onBridge) &&
                      this.isCloseEnoughToDest(s, s.tile, this.options?.closeEnoughTiles)
                    )
                      return (
                        (s.moveTrait.lastMoveResult = w.MoveResult.CloseEnough),
                        this.log(s, 'bail_waypoints_blocked_close_enough'),
                        !0
                      );
                    if (
                      !(
                        0 === this.options?.closeEnoughTiles ||
                        (Math.abs(s.tile.rx - this.targetTile.rx) <= 1 && Math.abs(s.tile.ry - this.targetTile.ry) <= 1)
                      )
                    )
                      return (
                        (this.needsPathUpdate = !0),
                        this.blockedPathNodes.push(
                          ...this.path.slice(0, this.path.indexOf(pathNode) + 1).map((node) => ({
                            node,
                            obj: this.findObstacles(node, s)[0]!.obj,
                          })),
                        ),
                        s.moveTrait.velocity.set(0, 0, 0),
                        this.log(s, 'repath_waypoints_blocked_too_far'),
                        !1
                      );
                  }
                  const detourPath =
                    -1 !== lastFreePathIndex
                      ? (() => {
                          const detourNode = this.path[lastFreePathIndex]!;
                          return map.terrain.computePath(
                            s.rules.speedType,
                            s.isInfantry(),
                            s.tile,
                            s.onBridge,
                            detourNode.tile,
                            !!detourNode.onBridge,
                            {
                              allowOutsidePlayableArea: this.options?.allowOutsidePlayableArea,
                              maxExpandedNodes: 15,
                              bestEffort: !1,
                              ...this.getThreatPathOptions(s),
                              excludeTiles: (node) =>
                                !!this
                                  .findObstacles(node, s)
                                  .filter((candidate) => !this.options?.ignoredBlockers?.includes(candidate.obj)).length,
                              ignoredBlockers: this.options?.ignoredBlockers,
                            },
                          );
                        })()
                      : [];
                  if (detourPath.length || blocker.owner !== s.owner || 1 !== pathNodes.length)
                    return detourPath.length
                      ? (this.path.splice(lastFreePathIndex, this.path.length, ...detourPath),
                        (s.moveTrait.currentWaypoint = void 0),
                        (s.moveTrait.moveState = w.MoveState.ReachedNextWaypoint),
                        this.onTick(s))
                      : (() => {
                          const weapon = this.selectWeaponVsObstacle(s, blocker);
                          return weapon
                            ? (this.children.push(
                                s.attackTrait!.createAttackTask(this.game, blocker, blocker.tile, weapon, {
                                  passive: !0,
                                  holdGround: !0,
                                }),
                              ),
                              s.moveTrait.velocity.set(0, 0, 0))
                            : this.options?.forceWaitOnPathBlocked
                              ? (this.children.push(new WaitTicksTask(j)),
                                (this.inPlanningForTicks = 0),
                                s.moveTrait.velocity.set(0, 0, 0),
                                (s.moveTrait.collisionState = w.CollisionState.Waiting))
                              : ((this.needsPathUpdate = !0),
                                this.blockedPathNodes.push({ node: pathNode, obj: blocker }),
                                blocker.isBuilding() && (this.allObstaclesAreBlockers = !0),
                                this.log(s, 'repath_unavoidable_blocker ' + blocker.id),
                                s.moveTrait.velocity.set(0, 0, 0)),
                            !1;
                        })();
                  const blockerHasTasks = blocker.unitOrderTrait.hasTasks();
                  if (
                    this.pushTried ||
                    blocker.isBuilding() ||
                    blocker.moveTrait.collisionState === w.CollisionState.Waiting ||
                    blockerHasTasks ||
                    (blocker.isAircraft() && blocker.missileSpawnTrait)
                  )
                    return (
                      !this.options?.forceWaitOnPathBlocked &&
                      (blocker.isBuilding() ||
                        (blockerHasTasks && blocker.moveTrait.moveState === w.MoveState.Idle) ||
                        this.inPlanningForTicks + j > N)
                        ? ((this.needsPathUpdate = !0),
                          (this.allObstaclesAreBlockers = !0),
                          this.log(s, 'repath_blocker_busy_wait_timeout ' + blocker.id),
                          s.moveTrait.velocity.set(0, 0, 0))
                        : (this.children.push(new WaitTicksTask(j)),
                          this.options?.forceWaitOnPathBlocked
                            ? (this.inPlanningForTicks = 0)
                            : (this.inPlanningForTicks += j),
                          s.moveTrait.velocity.set(0, 0, 0),
                          (s.moveTrait.collisionState = w.CollisionState.Waiting)),
                      !1
                    );
                  const pushDirection = new k.Vector2(blocker.tile.rx - s.tile.rx, blocker.tile.ry - s.tile.ry);
                  return (
                    (this.pushTried = !0),
                    blocker.unitOrderTrait.addTask(new MoveAsideTask(this.game, pushDirection)),
                    this.children.push(new WaitTicksTask(1)),
                    s.moveTrait.velocity.set(0, 0, 0),
                    (s.moveTrait.collisionState = w.CollisionState.Waiting),
                    this.log(s, 'push ' + blocker.id),
                    !1
                  );
                }
                if (blocker.isInfantry() && s.isInfantry()) {
                  const freeSubCell = this.findFreeSubCell(s, pathNode);
                  if (void 0 !== freeSubCell) return (this.relocateToSubCell(s, freeSubCell), this.onTick(s));
                }
                if (!movingSpeed)
                  return (this.inPlanningForTicks > j && (s.moveTrait.collisionState = w.CollisionState.Waiting), !1);
                if (180 === Math.abs(s.direction - blocker.direction))
                  return (
                    s.moveTrait.velocity.set(0, 0, 0),
                    (s.moveTrait.collisionState = w.CollisionState.Waiting),
                    !1
                  );
                if (Math.abs(s.direction - blocker.direction) <= 45 && blockerSpeed * B < movingSpeed) {
                  const currentPathIndex = this.path.indexOf(pathNode);
                  if (5 <= currentPathIndex) {
                    const rerouteStartIndex = b.findIndexReverse(
                      this.path.slice(0, currentPathIndex - 5),
                      (node) => !this.findObstacles(node, s).length,
                    );
                    if (-1 !== rerouteStartIndex) {
                      const rerouteNode = this.path[rerouteStartIndex]!;
                      const reroutePath = map.terrain.computePath(
                        s.rules.speedType,
                        s.isInfantry(),
                        s.tile,
                        s.onBridge,
                        rerouteNode.tile,
                        !!rerouteNode.onBridge,
                        {
                          allowOutsidePlayableArea: this.options?.allowOutsidePlayableArea,
                          maxExpandedNodes: 15,
                          bestEffort: !1,
                          crushWalls,
                          ...this.getThreatPathOptions(s),
                          excludeTiles: (tileNode) =>
                            !!this.findObstacles(tileNode, s).length ||
                            this.path.findIndex((node) => node.tile === tileNode.tile && node.onBridge === tileNode.onBridge) >
                              rerouteStartIndex,
                        },
                      );
                      if (reroutePath.length)
                        return (
                          this.path.splice(rerouteStartIndex, this.path.length, ...reroutePath),
                          (s.moveTrait.currentWaypoint = void 0),
                          (s.moveTrait.moveState = w.MoveState.ReachedNextWaypoint),
                          this.onTick(s)
                        );
                    }
                  }
                  return (
                    (s.moveTrait.collisionState = w.CollisionState.Waiting),
                    s.moveTrait.velocity.set(0, 0, 0),
                    !1
                  );
                }
                return (s.moveTrait.velocity.set(0, 0, 0), (s.moveTrait.collisionState = w.CollisionState.Waiting), !1);
              }
            }
          }
          if (!factoryExitLane && s.rules.speedType === S.SpeedType.Track && movingSpeed) {
            const waypointIndex = this.path.indexOf(s.moveTrait.currentWaypoint!);
            if (0 < waypointIndex) {
              const previousPathNode = this.path[waypointIndex - 1]!;
              for (const unit of map
                .getGroundObjectsOnTile(previousPathNode.tile)
                .filter(
                  (object) =>
                    object.isUnit() &&
                    object.onBridge === !!previousPathNode.onBridge &&
                    object.rules.crushable &&
                    object.veteranTrait?.hasVeteranAbility(I.VeteranAbility.SCATTER) &&
                    !this.game.areFriendly(s, object),
                ))
                unit.unitOrderTrait.hasTasks() ||
                  unit.unitOrderTrait.addTask(new ScatterTask(this.game));
            }
          }
          s.moveTrait.reservedPathNodes.length ||
            (s.moveTrait.reservedPathNodes.push(...pathNodes),
            pathNodes.forEach((pathNode) => {
              map.tileOccupation.occupySingleTile(pathNode.tile, s);
            }));
        }
        ((s.moveTrait.moveState = w.MoveState.Moving),
          (this.inPlanningForTicks = void 0),
          (this.unreachableTargets.length = 0),
          (this.pushTried = !1),
          s.moveTrait.collisionState === w.CollisionState.Waiting &&
            (s.moveTrait.collisionState = w.CollisionState.Resolved));
      }
      if (s.moveTrait.moveState === w.MoveState.Moving) {
        if (factoryExitLane && s.moveTrait.currentWaypoint) {
          // Keep the committed waypoint and reservation when something enters the lane mid-step.
          if (!this.isFactoryExitWaypointClear(s, s.moveTrait.currentWaypoint, factoryExitLane)) return this.waitForFactoryExit(s);
          s.moveTrait.collisionState = w.CollisionState.Resolved;
        }
        const locomotor = s.moveTrait.locomotor;
        const { distance, done, isTeleport } = locomotor.tick(
          s,
          this.currentWaypointLeptons,
          this.destinationLeptons,
          (this.isCancelling() || !this.path.length) && !this.cancelRepositionPending,
          this.options?.allowOutsidePlayableArea,
        );
        if (
          (isTeleport &&
            s.traits.filter(M.NotifyTeleport).forEach((trait) => {
              trait[M.NotifyTeleport.onBeforeTeleport](s, this.game, !0, !0);
            }),
          distance.length())
        ) {
          const previousTile = s.tile;
          const allowOutOfBounds = locomotor.allowOutOfBounds;
          if (
            (distance.y
              ? (() => {
                  const previousElevation = s.tileElevation;
                  ((s.position.moveByLeptons3(distance, allowOutOfBounds),
                    s.moveTrait.handleElevationChange(previousElevation, this.game)));
                })()
              : s.position.moveByLeptons(distance.x, distance.z, allowOutOfBounds),
            s.tile !== previousTile)
          ) {
            const previousBridge = s.onBridge ? this.game.map.tileOccupation.getBridgeOnTile(previousTile) : void 0;
            const pathNode = b.findReverse(this.path, (node) => node.tile === s.tile);
            let bridge = pathNode
              ? pathNode.onBridge
              : previousBridge || s.moveTrait.currentWaypoint!.onBridge
                ? this.game.map.tileOccupation.getBridgeOnTile(s.tile)
                : void 0;
            if (
              (bridge?.isDestroyed && (bridge = void 0),
              s.moveTrait.handleTileChange(previousTile, bridge, !1, this.game, isTeleport),
              isTeleport &&
                ((s.moveTrait.lastTeleportTick = this.game.currentTick),
                this.game.events.dispatch(new A.ObjectTeleportEvent(s, !0, previousTile))),
              s.isDestroyed)
            )
              return !0;
            if (this.options?.onEnterPlayableArea && !map.isWithinBounds(previousTile) && map.isWithinBounds(s.tile))
              this.options.onEnterPlayableArea(previousTile, s.tile);
          }
        }
        if (done && this.stopAtCommittedWaypoint) return true;
        if (done) return ((s.moveTrait.moveState = w.MoveState.ReachedNextWaypoint), this.onTick(s));
      }
      return !1;
    }
    selectWeaponVsObstacle(e: MoveTaskUnit, t: MoveTaskUnit): MoveTaskWeapon | undefined {
      let i;
      if (
        !this.game.areFriendly(e, t) &&
        e.attackTrait &&
        !e.attackTrait.isDisabled() &&
        e.attackTrait.isIdle() &&
        (i = e.attackTrait.selectWeaponVersus(e, t, this.game, !1, !0)) &&
        i.name !== e.armedTrait?.deathWeapon?.name &&
        (!i.rules.limboLaunch || !i.warhead.rules.parasite) &&
        !i.warhead.rules.mindControl
      )
        return i;
    }
    findRelocationTile(startTile: MoveTaskTile, sourceBridge: MoveTaskBridge | undefined, unit: MoveTaskUnit): MoveTaskTile | undefined;
    findRelocationTile(
      startTile: MoveTaskMethodTile,
      sourceBridge: MoveTaskBridge | boolean | undefined,
      unit: MoveTaskMethodUnit,
    ): MoveTaskTile | undefined;
    findRelocationTile(startTile: any, sourceBridge: any, unit: any): MoveTaskTile | undefined {
      const map = this.game.map;
      let relocationTile: MoveTaskTile | undefined;
      if (unit.rules.movementZone === v.MovementZone.Fly) {
        const isEligibleAirTile = (tile: MoveTaskTile): boolean =>
          !map.tileOccupation
            .getGroundObjectsOnTile(tile)
            .some((object) => (object.isBuilding() && !object.isDestroyed) || object.isTerrain() || (object.isOverlay() && object.rules.isARock)) &&
          (unit.rules.locomotor !== d.LocomotorType.Jumpjet ||
            0 < this.game.map.terrain.getPassableSpeed(tile, S.SpeedType.Amphibious, unit.isInfantry(), !!tile.onBridgeLandType,
              undefined, false, undefined, false, this.options?.allowOutsidePlayableArea));
        const randomFinder = new u.RandomTileFinder(map.tiles, map.mapBounds, startTile, 1, this.game, isEligibleAirTile);
        if (((relocationTile = randomFinder.getNextTile()), !relocationTile)) {
          const radialFinder = new h.RadialTileFinder(
            map.tiles,
            map.mapBounds,
            startTile,
            unit.getFoundation(),
            2,
            15,
            isEligibleAirTile,
            !this.options?.allowOutsidePlayableArea,
          );
          relocationTile = radialFinder.getNextTile();
        }
      } else {
        const crushWalls = canCrushConcreteWalls(unit);
        const islandIdMap =
          !this.options?.ignoredBlockers?.length &&
          map.terrain.getPassableSpeed(unit.tile, unit.rules.speedType, unit.isInfantry(), unit.onBridge,
            undefined, false, undefined, crushWalls, this.options?.allowOutsidePlayableArea)
            ? map.terrain.getIslandIdMap(unit.rules.speedType, unit.isInfantry(), crushWalls, this.options?.allowOutsidePlayableArea)
            : void 0;
        const sourceIslandId = islandIdMap?.get(unit.tile, unit.onBridge);
        const positionHelper = new c.MovePositionHelper(map);
        const radialFinder = new h.RadialTileFinder(
          map.tiles,
          map.mapBounds,
          startTile,
          {
            width: 1,
            height: 1,
          },
          0,
          5,
          (tile) => {
            const bridge = !sourceBridge || sourceBridge.isHighBridge() ? map.tileOccupation.getBridgeOnTile(tile) : void 0;
            return (
              !this.unreachableTargets.find((target) => target.tile === tile && target.toBridge === !!bridge) &&
              (unit.zone === O.ZoneType.Air ||
                (islandIdMap?.get(tile, !!bridge) === sourceIslandId &&
                  !this.findObstacles(
                    {
                      tile,
                      onBridge: bridge,
                    },
                    unit,
                  ).length &&
                  positionHelper.isEligibleTile(tile, bridge, sourceBridge, startTile))) &&
              this.canStopAtTile(unit, tile, !!bridge)
            );
          },
          !this.options?.allowOutsidePlayableArea,
        );
        relocationTile = radialFinder.getNextTile();
      }
      return relocationTile;
    }
    findFreeSubCell(t: MoveTaskUnit, i: MoveTaskPathNode): number | undefined {
      let e = this.game.map.getGroundObjectsOnTile(i.tile);
      var r = e
          .filter((e) => e.isInfantry() && e.onBridge === !!i.onBridge && e !== t)
          .map((e) => e.position.desiredSubCell),
        s = e
          .filter((e) => e.isTerrain())
          .map((e) => e.rules.getOccupiedSubCells(this.game.map.getTheaterType()))
          .flat();
      let a = [...r, ...s];
      return n.Infantry.SUB_CELLS.find((e) => -1 === a.indexOf(e));
    }
    relocateToSubCell(e: MoveTaskUnit, t: number): void {
      e.position.desiredSubCell = t;
      var i = e.position.computeSubCellOffset(t);
      ((this.targetOffset = i),
        this.currentWaypointLeptons
          .set(e.moveTrait.currentWaypoint!.tile.rx, e.moveTrait.currentWaypoint!.tile.ry)
          .multiplyScalar(x.Coords.LEPTONS_PER_TILE)
          .add(this.targetOffset),
        this.updateDestination(this.path, this.targetOffset),
        e.moveTrait.locomotor.onWaypointUpdate?.(e, this.currentWaypointLeptons, this.destinationLeptons));
    }
    getTargetLinesConfig(e: MoveTaskUnit): MoveTaskTargetLinesConfig {
      var t, i;
      return (
        this.path ||
        ((t = new LocomotorFactory(this.game).create(e) as MoveTaskLocomotor),
          !this.options?.factoryExitLane &&
          (this.options?.allowOutOfBoundsTarget || this.options?.allowOutsidePlayableArea || this.game.map.mapBounds.isWithinBounds(this.targetTile)) &&
          e.rules.movementZone !== v.MovementZone.Fly &&
          !t.ignoresTerrain &&
          e.unitOrderTrait.getCurrentTask()?.isCancelling()
            ? this.groundPathPlan ||
              ((i = this.computeGroundPath(e)),
              (this.targetLinesConfig.pathNodes = i.path),
              i.path.length && (this.groundPathPlan = i))
            : ((i = e.moveTrait).locomotor ?? (i.locomotor = t), this.computePath(e, e.moveTrait.locomotor)),
          (this.targetLinesConfig.isRecalc = !1)),
        this.targetLinesConfig
      );
    }
    log(e: MoveTaskUnit, t: string): void {
      this.logger.debug(`<${e.id}>: ` + t);
    }
  }),
  (__export_MoveTask = l));
/** Typed class export — value was previously `any` via unannotated `let __export_MoveTask`. */
export const MoveTask: typeof l = l;
export type MoveTask = InstanceType<typeof l>;
