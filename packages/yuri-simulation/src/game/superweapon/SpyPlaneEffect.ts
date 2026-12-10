import { Coords } from '../Coords';
import { ObjectType } from '../../engine/type/ObjectType';
import { MoveTask } from '../gameobject/task/move/MoveTask';
import type { MoveTaskGame } from '../gameobject/task/move/MoveTaskTypes';
import { UnlandableTrait } from '../gameobject/trait/UnlandableTrait';
import { FacingUtil } from '../gameobject/unit/FacingUtil';
import { RangeHelper, type RangeTileOccupation } from '../gameobject/unit/RangeHelper';
import { ZoneType } from '../gameobject/unit/ZoneType';
import { Vector2 } from '../math/Vector2';
import { bresenham } from '../../util/bresenham';
import { SuperWeaponEffect } from './SuperWeaponEffect';
import type { MapTilePosition3d } from '../map/TileTypes';
import { TriggerSoundFxEvent } from '../event/TriggerSoundFxEvent';

/**
 * YR Spy Plane (`Type=SpyPlane` / SpyPlaneSpecial).
 *
 * The original approach uses the primary camera weapon's Range and Damage
 * for the snapshot gate and radius. The overfly keeps revealing silently.
 */

enum SpyPlaneState {
  Spawning,
  EnRoute,
  Passing,
}

interface SpyPlaneTile extends MapTilePosition3d {
  onBridgeLandType?: unknown;
}

interface SpyPlaneRules {
  flightLevel?: number;
}

interface SpyPlaneOwner {
  /* owner identity only */
}

interface SpyPlaneTaskQueue {
  addTask(task: unknown): void;
  hasTasks(): boolean;
}

interface SpyPlaneTraitCollection {
  get(trait: unknown): { setEnabled(enabled: boolean): void };
}

interface SpyPlaneAircraft {
  isDestroyed: boolean;
  isCrashing: boolean;
  onBridge: boolean;
  direction: number;
  position: { tileElevation: number };
  primaryWeapon?: { rules: { damage: number; range: number } };
  rules: SpyPlaneRules;
  tile: SpyPlaneTile;
  unitOrderTrait: SpyPlaneTaskQueue;
  traits: SpyPlaneTraitCollection;
  zone: ZoneType;
}

interface SpyPlaneTiles {
  getByMapCoords(rx: number, ry: number): SpyPlaneTile | undefined;
  getPlaceholderTile(rx: number, ry: number): SpyPlaneTile;
  getMapSize(): { width: number; height: number };
}

export interface SpyPlaneGame extends MoveTaskGame {
  currentTick: number;
  events: { dispatch(event: InstanceType<typeof TriggerSoundFxEvent<SpyPlaneTile>>): void };
  map: MoveTaskGame['map'] & {
    tiles: SpyPlaneTiles;
    tileOccupation: RangeTileOccupation;
    isWithinHardBounds(position: Pick<Vector2, 'x' | 'y'>): boolean;
  };
  rules: {
    general: {
      flightLevel: number;
      cameraRange: number;
    };
    audioVisual: {
      spyPlaneCamera?: string;
      spyPlaneCameraFrames: number;
    };
    getObject(name: string, type: ObjectType): SpyPlaneRules;
  };
  generateRandomInt(min: number, max: number): number;
  createUnitForPlayer(rules: SpyPlaneRules, owner: SpyPlaneOwner): SpyPlaneAircraft;
  spawnObject(object: SpyPlaneAircraft, tile: SpyPlaneTile): void;
  unspawnObject(object: SpyPlaneAircraft): void;
  mapShroudTrait: {
    getPlayerShroud(player: SpyPlaneOwner):
      | { revealAround(tile: SpyPlaneTile, radius: number): void }
      | undefined;
  };
}

/** Stock rulesmd aircraft for SpyPlaneSpecial (not INI-configurable on the SW). */
export const SPY_PLANE_AIRCRAFT = 'SPYP';

export class SpyPlaneEffect extends SuperWeaponEffect<
  unknown,
  SpyPlaneOwner,
  SpyPlaneTile,
  SpyPlaneGame
> {
  private state = SpyPlaneState.Spawning;
  private plane: SpyPlaneAircraft | undefined;
  private nextCameraTick = 0;

  onStart(_game: SpyPlaneGame): void {
    // Delay-free: spy plane launches immediately like stock SW fire.
  }

  onTick(game: SpyPlaneGame): boolean {
    if (this.state === SpyPlaneState.Spawning) {
      this.spawnPlane(game);
      this.state = SpyPlaneState.EnRoute;
      return false;
    }

    const plane = this.plane;
    if (!plane || plane.isDestroyed || plane.isCrashing) {
      return true;
    }

    if (!plane.unitOrderTrait.hasTasks()) {
      plane.traits.get(UnlandableTrait).setEnabled(true);
      game.unspawnObject(plane);
      this.plane = undefined;
      return true;
    }

    if (game.currentTick < this.nextCameraTick) return false;
    const approaching = this.state === SpyPlaneState.EnRoute;
    const range = new RangeHelper(game.map.tileOccupation);
    const camera = plane.primaryWeapon?.rules;
    const audiovisual = game.rules.audioVisual;
    if (camera && range.isInTileRange(plane.tile, this.tile, 0, camera.range)) {
      game.mapShroudTrait.getPlayerShroud(this.owner)?.revealAround(plane.tile, camera.damage);
      if (approaching && audiovisual.spyPlaneCamera) {
        game.events.dispatch(new TriggerSoundFxEvent(audiovisual.spyPlaneCamera, plane.tile));
      }
    }
    // gamemd Mission_SpyplaneApproach switches the mission inside three cells.
    if (approaching && range.isInTileRange(plane.tile, this.tile, 0, 3)) {
      this.state = SpyPlaneState.Passing;
    }
    this.nextCameraTick = game.currentTick + (approaching ? Math.max(1, audiovisual.spyPlaneCameraFrames) : 3);
    return false;
  }

  private spawnPlane(game: SpyPlaneGame): void {
    const target = new Vector2(this.tile.rx, this.tile.ry);
    const approach = this.getRandomApproach(game);
    const flight = this.computeFlightPath(target, approach, game);
    // Stock gamemd hardcodes SPYP for SpyPlaneSpecial (no General key).
    const planeRules = game.rules.getObject(SPY_PLANE_AIRCRAFT, ObjectType.Aircraft);
    const plane = (this.plane = game.createUnitForPlayer(planeRules, this.owner));
    game.spawnObject(plane, flight.fromTile);
    plane.direction = FacingUtil.fromMapCoords(
      target.clone().sub(new Vector2(flight.fromTile.rx, flight.fromTile.ry)),
    );
    plane.position.tileElevation = Coords.worldToTileHeight(
      plane.rules.flightLevel ?? game.rules.general.flightLevel,
    );
    plane.zone = ZoneType.Air;
    plane.onBridge = false;
    plane.unitOrderTrait.addTask(
      new MoveTask(game, flight.toTile, false, { allowOutOfBoundsTarget: true }),
    );
    plane.traits.get(UnlandableTrait).setEnabled(false);
  }

  private getRandomApproach(game: SpyPlaneGame): Vector2 {
    const size = game.map.tiles.getMapSize();
    return [
      new Vector2(0, 0),
      new Vector2(Math.floor(size.width / 2), 0),
      new Vector2(0, Math.floor(size.height / 2)),
    ][game.generateRandomInt(0, 2)]!;
  }

  private computeFlightPath(
    source: Vector2,
    approach: Vector2,
    game: SpyPlaneGame,
  ): { fromTile: SpyPlaneTile; toTile: SpyPlaneTile } {
    if (approach.equals(source)) {
      approach = approach.clone().add(new Vector2(1, 0));
    }
    const direction = source.clone().sub(approach);
    // Extend past the target so FlyBy continues off-map (≈ CameraRange*2 beyond).
    const overshoot = Math.max(8, (game.rules.general.cameraRange || 9) * 2);
    const end = approach
      .clone()
      .add(direction.clone().setLength(direction.length() + overshoot))
      .floor();
    const path = bresenham(approach.x, approach.y, end.x, end.y).map(
      (point) =>
        game.map.tiles.getByMapCoords(point.x, point.y) ??
        game.map.tiles.getPlaceholderTile(point.x, point.y),
    );
    while (path.length) {
      const tile = path[0]!;
      const world = Coords.tileToWorld(tile.rx + 0.5, tile.ry + 0.5);
      if (game.map.isWithinHardBounds(new Vector2(world.x, world.y))) break;
      path.shift();
    }
    if (!path.length) throw new Error('No valid spy-plane path found');
    return { fromTile: path[0]!, toTile: path[path.length - 1]! };
  }
}
