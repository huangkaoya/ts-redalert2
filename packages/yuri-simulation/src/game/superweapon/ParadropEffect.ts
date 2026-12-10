import { Coords } from '../Coords';
import { ObjectType } from '../../engine/type/ObjectType';
import { Infantry } from '../gameobject/Infantry';
import { StanceType } from '../gameobject/infantry/StanceType';
import { MoveTask } from '../gameobject/task/move/MoveTask';
import type { MoveTaskGame } from '../gameobject/task/move/MoveTaskTypes';
import { ParadropTask, type ParadropGame as ParadropTaskGame } from '../gameobject/task/ParadropTask';
import { UnlandableTrait } from '../gameobject/trait/UnlandableTrait';
import { FacingUtil } from '../gameobject/unit/FacingUtil';
import { RangeHelper, type RangeTileOccupation } from '../gameobject/unit/RangeHelper';
import { VeteranLevel } from '../gameobject/unit/VeteranLevel';
import { ZoneType } from '../gameobject/unit/ZoneType';
import { GameSpeed } from '../GameSpeed';
import { RadialTileFinder } from '../map/tileFinder/RadialTileFinder';
import type { DirectionalTileCollection } from '../map/tileFinder/DirectionalTileFinder';
import type { TileFinderBounds } from '../map/tileFinder/TileFinderTypes';
import { Vector2 } from '../math/Vector2';
import { bresenham } from '../../util/bresenham';
import { SuperWeaponEffect } from './SuperWeaponEffect';
import type { MapTilePosition3d } from '../map/TileTypes';

enum ParadropState {
  Spawning,
  EnRoute,
  Dropping,
  TurningAround,
}

export interface ParadropSquad {
  inf: string;
  num: number;
  veteranLevel?: VeteranLevel;
}

/** The payload of one activation, including every aircraft it dispatches. */
export interface ParadropDeliveryObserver {
  /** Runs when a ready power creates its flight effects. */
  onStart?(): void;
  onPassengerSpawn(unitId: number): void;
  /** Runs after the final flight resolves, or on rejection without an onStart. */
  onComplete(): void;
}

interface ParadropTile extends MapTilePosition3d {
  onBridgeLandType?: unknown;
}

interface ParadropRules {
  speedType: unknown;
  trainable: boolean;
  flightLevel?: number;
}

export interface ParadropOwner {
  canProduceVeteran(rules: ParadropRules): boolean;
}

interface ParadropActiveTask {
  forceCancel(object: ParadropPlane): void;
  updateTarget(tile: ParadropTile, onBridge: boolean): void;
}

interface ParadropTaskQueue {
  addTask(task: unknown): void;
  hasTasks(): boolean;
  getCurrentTask(): ParadropActiveTask;
}

interface ParadropTraitCollection {
  get(trait: unknown): { setEnabled(enabled: boolean): void };
}

interface ParadropPosition {
  subCell: number;
  tileElevation: number;
}

interface ParadropUnit {
  id: number;
  isDestroyed: boolean;
  isCrashing: boolean;
  onBridge: boolean;
  position: ParadropPosition;
  rules: ParadropRules;
  tile: ParadropTile;
  tileElevation: number;
  unitOrderTrait: ParadropTaskQueue;
  traits: ParadropTraitCollection;
  zone: ZoneType;
  isBuilding(): boolean;
  isInfantry(): boolean;
  isTerrain(): boolean;
  isVehicle(): boolean;
}

interface ParadropPlane extends ParadropUnit {
  direction: number;
}

interface ParadropInfantry extends ParadropUnit {
  stance: StanceType;
  veteranTrait?: { setVeteranLevel(level: VeteranLevel): void };
}

interface ParadropTiles extends DirectionalTileCollection<ParadropTile> {
  getMapSize(): { width: number; height: number };
  getPlaceholderTile(rx: number, ry: number): ParadropTile;
}

interface ParadropMap {
  tiles: ParadropTiles;
  mapBounds: TileFinderBounds<ParadropTile>;
  terrain: { getPassableSpeed(tile: ParadropTile, speedType: unknown, infantry: boolean, onBridge: boolean): number };
  tileOccupation: RangeTileOccupation & { getBridgeOnTile(tile: ParadropTile): { tileElevation: number } };
  getGroundObjectsOnTile(tile: ParadropTile): ParadropUnit[];
  isWithinHardBounds(position: Pick<Vector2, 'x' | 'y'>): boolean;
  getTheaterType(): unknown;
}

interface ParadropGame extends ParadropTaskGame, MoveTaskGame {
  map: ParadropMap & MoveTaskGame['map'] & ParadropTaskGame['map'];
  rules: {
    general: {
      flightLevel: number;
      parachuteMaxFallRate: number;
      paradrop: { paradropPlane: string; paradropRadius: number };
    };
    getObject(name: string, type: ObjectType): ParadropRules;
  };
  generateRandomInt(min: number, max: number): number;
  createUnitForPlayer(rules: ParadropRules, owner: ParadropOwner): ParadropUnit;
  spawnObject(object: ParadropUnit, tile: ParadropTile): void;
}

export interface ParadropEffectOptions {
  /** Exact RA2 TeamType TransportWaypoint used as the aircraft approach origin. */
  sourceTile?: MapTilePosition3d;
  /** Configure a passenger before spawn/occupation events become visible. */
  configurePassenger?: (passenger: unknown) => void;
  onPassengerSpawn?: (passenger: ParadropInfantry) => void;
  onComplete?: (passengers: readonly unknown[]) => void;
}

interface PassengerQueueEntry {
  rules: ParadropRules;
  remaining: number;
  veteranLevel?: VeteranLevel;
}

const PARADROP_SPAWN_DELAY = 5 * GameSpeed.BASE_TICKS_PER_SECOND;

/**
 * One RA2 paradrop aircraft with one or more TaskForce infantry entries.
 * Superweapon callers still pass one squad; campaign reinforcement callers can
 * pass the heterogeneous TaskForce that the original plane carries.
 */
export class ParadropEffect extends SuperWeaponEffect<unknown, ParadropOwner, ParadropTile, ParadropGame> {
  private readonly squads: readonly ParadropSquad[];
  private readonly options: ParadropEffectOptions;
  private readonly passengers: ParadropInfantry[] = [];
  private readonly passengerQueue: PassengerQueueEntry[] = [];
  private state = ParadropState.Spawning;
  private failedAttempts = 0;
  private spawnDelay: number;
  private targetTile: ParadropTile | undefined;
  private plane: ParadropPlane | undefined;
  private completionNotified = false;

  constructor(
    type: unknown,
    owner: ParadropOwner,
    tile: ParadropTile,
    squads: ParadropSquad | readonly ParadropSquad[],
    delay: number,
    options: ParadropEffectOptions = {},
  ) {
    super(type, owner, tile);
    this.squads = Array.isArray(squads) ? squads : [squads];
    this.spawnDelay = delay * PARADROP_SPAWN_DELAY;
    this.options = options;
  }

  onStart(game: ParadropGame): void {
    for (const squad of this.squads) {
      if (squad.num <= 0) continue;
      this.passengerQueue.push({
        rules: game.rules.getObject(squad.inf, ObjectType.Infantry),
        remaining: squad.num,
        veteranLevel: squad.veteranLevel,
      });
    }
  }

  onTick(game: ParadropGame): boolean {
    if (this.state === ParadropState.Spawning) {
      if (this.spawnDelay > 0) {
        this.spawnDelay--;
        return false;
      }
      const entry = this.getPassengerEntry();
      if (!entry) return this.finish();
      const targetTile = this.findTargetTile(game, entry.rules);
      if (!targetTile) return this.finish();
      this.targetTile = targetTile;
      this.spawnPlane(game, targetTile);
      this.state = ParadropState.EnRoute;
    }

    const plane = this.plane;
    if (!plane || plane.isDestroyed || plane.isCrashing) return this.finish();
    const targetTile = this.targetTile!;
    if (!plane.unitOrderTrait.hasTasks()) {
      this.state = ParadropState.TurningAround;
      plane.unitOrderTrait.addTask(new MoveTask(game, targetTile, false, { allowOutOfBoundsTarget: true }));
      return false;
    }

    const radius = game.rules.general.paradrop.paradropRadius / Coords.LEPTONS_PER_TILE;
    const inRange = new RangeHelper(game.map.tileOccupation).isInTileRange(plane.tile, targetTile, 0, radius);
    if (this.state === ParadropState.EnRoute && inRange) this.state = ParadropState.Dropping;

    if (this.state === ParadropState.Dropping) {
      const entry = this.getPassengerEntry();
      if (inRange && entry) {
        const planeTile = plane.tile;
        const onBridge = !!planeTile.onBridgeLandType;
        if (this.failedAttempts > 5 && game.map.mapBounds.isWithinBounds(planeTile)) {
          for (const queued of this.passengerQueue) queued.remaining = 0;
          return false;
        }
        if (game.map.terrain.getPassableSpeed(planeTile, entry.rules.speedType, true, onBridge) <= 0) return false;
        const objects = game.map.getGroundObjectsOnTile(planeTile);
        if (objects.some((object) =>
          (object.isVehicle() && object.onBridge === onBridge) ||
          (object.isBuilding() && !object.isDestroyed) ||
          (object.isInfantry() && (object as ParadropInfantry).stance === StanceType.Paradrop),
        )) return false;
        const subCell = this.findFreeSubCell(game, planeTile);
        if (subCell === undefined) return false;
        this.dropPassenger(game, entry, planeTile, onBridge, subCell);
      } else if (!entry) {
        plane.unitOrderTrait.getCurrentTask().forceCancel(plane);
        plane.traits.get(UnlandableTrait).setEnabled(true);
        return this.finish();
      } else {
        this.failedAttempts++;
        this.state = ParadropState.TurningAround;
        plane.unitOrderTrait.getCurrentTask().updateTarget(targetTile, !!targetTile.onBridgeLandType);
      }
    }

    if (this.state === ParadropState.TurningAround && inRange) {
      const outbound = this.computeFlightPath(
        new Vector2(targetTile.rx, targetTile.ry),
        new Vector2(plane.tile.rx, plane.tile.ry),
        game,
      ).toTile;
      plane.unitOrderTrait.getCurrentTask().updateTarget(outbound, false);
      this.state = ParadropState.EnRoute;
    }
    return false;
  }

  private findTargetTile(game: ParadropGame, passengerRules: ParadropRules): ParadropTile | undefined {
    return new RadialTileFinder(
      game.map.tiles,
      game.map.mapBounds,
      this.tile,
      { width: 1, height: 1 },
      0,
      50,
      (tile) => game.map.terrain.getPassableSpeed(tile, passengerRules.speedType, true, !!tile.onBridgeLandType) > 0,
    ).getNextTile();
  }

  private spawnPlane(game: ParadropGame, targetTile: ParadropTile): void {
    const target = new Vector2(targetTile.rx, targetTile.ry);
    const approach = this.options.sourceTile
      ? new Vector2(this.options.sourceTile.rx, this.options.sourceTile.ry)
      : this.getRandomApproach(game);
    const flight = this.computeFlightPath(target, approach, game);
    const planeRules = game.rules.getObject(game.rules.general.paradrop.paradropPlane, ObjectType.Aircraft);
    const plane = this.plane = game.createUnitForPlayer(planeRules, this.owner) as ParadropPlane;
    game.spawnObject(plane, flight.fromTile);
    plane.direction = FacingUtil.fromMapCoords(target.clone().sub(new Vector2(flight.fromTile.rx, flight.fromTile.ry)));
    plane.position.tileElevation = Coords.worldToTileHeight(plane.rules.flightLevel ?? game.rules.general.flightLevel);
    plane.zone = ZoneType.Air;
    plane.onBridge = false;
    plane.unitOrderTrait.addTask(new MoveTask(game, flight.toTile, false, { allowOutOfBoundsTarget: true }));
    plane.traits.get(UnlandableTrait).setEnabled(false);
  }

  private getRandomApproach(game: ParadropGame): Vector2 {
    const size = game.map.tiles.getMapSize();
    return [
      new Vector2(0, 0),
      new Vector2(Math.floor(size.width / 2), 0),
      new Vector2(0, Math.floor(size.height / 2)),
    ][game.generateRandomInt(0, 2)]!;
  }

  private computeFlightPath(source: Vector2, approach: Vector2, game: ParadropGame): { fromTile: ParadropTile; toTile: ParadropTile } {
    if (approach.equals(source)) throw new Error('Paradrop source and destination must be different');
    const direction = source.clone().sub(approach);
    const radius = game.rules.general.paradrop.paradropRadius / Coords.LEPTONS_PER_TILE;
    const end = approach.clone().add(direction.clone().setLength(direction.length() + 2 * radius)).floor();
    const path = bresenham(approach.x, approach.y, end.x, end.y)
      .map((point) => game.map.tiles.getByMapCoords(point.x, point.y) ?? game.map.tiles.getPlaceholderTile(point.x, point.y));
    while (path.length) {
      const tile = path[0]!;
      const world = Coords.tileToWorld(tile.rx + 0.5, tile.ry + 0.5);
      if (game.map.isWithinHardBounds(new Vector2(world.x, world.y))) break;
      path.shift();
    }
    if (!path.length) throw new Error('No valid paradrop path found');
    return { fromTile: path[0]!, toTile: path[path.length - 1]! };
  }

  private dropPassenger(
    game: ParadropGame,
    entry: PassengerQueueEntry,
    tile: ParadropTile,
    onBridge: boolean,
    subCell: number,
  ): void {
    entry.remaining--;
    const passenger = game.createUnitForPlayer(entry.rules, this.owner) as ParadropInfantry;
    passenger.stance = StanceType.Paradrop;
    passenger.position.tileElevation = this.plane!.tileElevation;
    passenger.position.subCell = subCell;
    passenger.onBridge = onBridge;
    if (entry.veteranLevel !== undefined) passenger.veteranTrait?.setVeteranLevel(entry.veteranLevel);
    else if (passenger.rules.trainable && this.owner.canProduceVeteran(passenger.rules))
      passenger.veteranTrait?.setVeteranLevel(VeteranLevel.Veteran);
    this.options.configurePassenger?.(passenger);
    game.spawnObject(passenger, tile);
    passenger.unitOrderTrait.addTask(new ParadropTask(game).setCancellable(false));
    this.passengers.push(passenger);
    this.options.onPassengerSpawn?.(passenger);
  }

  private getPassengerEntry(): PassengerQueueEntry | undefined {
    return this.passengerQueue.find((entry) => entry.remaining > 0);
  }

  private finish(): true {
    if (!this.completionNotified) {
      this.completionNotified = true;
      this.options.onComplete?.(this.passengers);
    }
    return true;
  }

  private findFreeSubCell(game: ParadropGame, tile: ParadropTile): number | undefined {
    const occupied = game.map.getGroundObjectsOnTile(tile)
      .filter((object) => object.isTerrain())
      .flatMap((object) => (object.rules as ParadropRules & {
        getOccupiedSubCells(theater: unknown): number[];
      }).getOccupiedSubCells(game.map.getTheaterType()));
    const cells = (Infantry.SUB_CELLS as number[]).filter((cell) => !occupied.includes(cell));
    if (!cells.length) return undefined;
    return cells.length > 1 ? cells[game.generateRandomInt(0, cells.length - 1)] : cells[0];
  }
}
