import { Coords } from '../../Coords';
import { FacingUtil } from '../unit/FacingUtil';
import { TargetUtil } from '../unit/TargetUtil';
import { circleContainsPoint } from '../../../util/geometry';
import { ZoneType } from '../unit/ZoneType';
import { ObjectLiftOffEvent } from '../../event/ObjectLiftOffEvent';
import { ObjectLandEvent } from '../../event/ObjectLandEvent';
import { SpeedType } from '../../type/SpeedType';
import { StanceType } from '../infantry/StanceType';
import { Vector2 } from '../../math/Vector2';
import { Vector3 } from '../../math/Vector3';
import type { Locomotor, LocomotorTickResult } from './Locomotor';
import type {
  AirLocomotorBridge,
  AirLocomotorTile,
  JumpjetCrashUnit,
  JumpjetStationaryGame,
  JumpjetStationaryGroundObject,
  JumpjetStationaryUnit,
} from './AirLocomotorStaticsTypes';
import type { MoveGame, MoveObject } from '../trait/MoveTrait';
import type { CircleLike } from '../../../util/geometry';

type JumpjetTile = AirLocomotorTile;
type Bridge = AirLocomotorBridge;

function artHeight(art: unknown): number {
  return art && typeof art === 'object' && 'height' in art && typeof (art as { height: unknown }).height === 'number'
    ? (art as { height: number }).height
    : 0;
}

/** Instance unit — extends stationary/crash static surfaces. */
interface JumpjetUnit extends JumpjetStationaryUnit, JumpjetCrashUnit {
  spinVelocity: number;
  position: JumpjetStationaryUnit['position'] & {
    getMapPosition(): Vector2;
  };
  moveTrait: JumpjetStationaryUnit['moveTrait'] & {
    velocity: ThreeVector3Like;
  };
  rules: JumpjetStationaryUnit['rules'] & JumpjetCrashUnit['rules'] & {
    jumpjetSpeed: number;
    jumpjetTurnRate: number;
  };
  isVehicle(): boolean;
}
interface MapObject {
  art: { height: number };
  dockTrait?: { isDocked(unit: JumpjetUnit): boolean };
  isBuilding(): boolean;
  isDestroyed: boolean;
  isInfantry(): boolean;
  isOverlay(): boolean;
  rules: { crate: boolean };
  stance: StanceType;
  tileElevation: number;
}
/** Ground/crate object surface used by tickStationary (fields optional for MoveTask assignability). */
export type JumpjetGroundObject = {
  art?: { height?: number };
  dockTrait?: { isDocked(unit: object): boolean };
  isBuilding(): boolean;
  isDestroyed?: boolean;
  isInfantry(): boolean;
  isOverlay(): boolean;
  rules?: { crate?: boolean };
  stance?: StanceType;
  tileElevation?: number;
};

interface JumpjetGame extends JumpjetStationaryGame {
  map: JumpjetStationaryGame['map'] & {
    clampWithinBounds(tile: JumpjetTile): JumpjetTile;
    getGroundObjectsOnTile(tile: JumpjetTile): JumpjetGroundObject[];
    isWithinBounds(tile: JumpjetTile): boolean;
    tiles: { getByMapCoords(rx: number, ry: number): JumpjetTile | undefined };
    terrain: JumpjetStationaryGame['map']['terrain'] & {
      findObstacles(node: { tile: JumpjetTile; onBridge: Bridge | undefined }, unit: JumpjetUnit): unknown[];
    };
    tileOccupation: JumpjetStationaryGame['map']['tileOccupation'] & {
      getGroundObjectsOnTile(tile: JumpjetTile): JumpjetGroundObject[];
    };
  };
}

class i implements Locomotor<JumpjetUnit, Vector2, unknown> {
  declare game: JumpjetGame;
  declare allowOutOfBounds: boolean;
  declare currentMoveDir: Vector2;
  declare currentHorizSpeed: number;
  declare cancelDestLeptons: Vector2 | undefined;
  declare lastClearZ: number | undefined;

  /** MoveTrait host types — unique shared surface, no castBridge at call site. */
  static tickStationary(unit: MoveObject, game: MoveGame): void {
    const task = unit.unitOrderTrait.getCurrentTask();
    const deployToLand = unit.rules.deployToLand;
    const deploying = deployToLand && task?.landDeployment && !task.isCancelling?.();
    const deployed = deployToLand && unit.deployerTrait?.isDeployed();
    const stayAirborne = deployToLand ? !deploying : unit.rules.balloonHover;
    if (unit.zone !== ZoneType.Air && stayAirborne && !deployed && !task) {
      unit.onBridge = false;
      unit.zone = ZoneType.Air;
      game.events.dispatch(new ObjectLiftOffEvent(unit));
    }
    if (unit.zone === ZoneType.Air) {
      let bridge = unit.tile.onBridgeLandType ? game.map.tileOccupation.getBridgeOnTile(unit.tile) : undefined;
      const canLand =
        !stayAirborne &&
        (!task?.preventLanding || !unit.rules.hoverAttack) &&
        (game.map.getGroundObjectsOnTile(unit.tile).find((object) => object.isBuilding() && object.dockTrait?.isDocked(unit)) ||
          (game.map.getTileZone(unit.tile) !== ZoneType.Water &&
            0 < game.map.terrain.getPassableSpeed(unit.tile, SpeedType.Foot, true, !!unit.tile.onBridgeLandType) &&
            game.map.terrain.findObstacles({ tile: unit.tile, onBridge: bridge }, unit).length === 0));
      const targetHeight = canLand
        ? Coords.tileHeightToWorld(unit.tile.z + (bridge?.tileElevation ?? 0))
        : Coords.tileHeightToWorld(
            unit.tile.z +
              game.map
                .getGroundObjectsOnTile(unit.tile)
                .filter((object) => !(object.isInfantry() && object.stance === StanceType.Paradrop))
                .reduce((height, object) => Math.max(height, (object.tileElevation ?? 0) + artHeight(object.art)), 0),
          ) + unit.rules.jumpjetHeight;
      const currentHeight = unit.position.worldPosition.y;
      if (targetHeight !== currentHeight) {
        const distance = Math.sign(targetHeight - currentHeight) * Math.min(unit.rules.jumpjetClimb, Math.abs(targetHeight - currentHeight));
        const elevation = unit.tileElevation;
        unit.position.moveByLeptons3(new Vector3(0, distance, 0));
        unit.moveTrait.handleElevationChange(elevation, game);
      } else if (canLand) {
        unit.zone = ZoneType.Ground;
        unit.onBridge = !!bridge;
        game.events.dispatch(new ObjectLandEvent(unit));
        const crate = game.map.tileOccupation.getGroundObjectsOnTile(unit.tile).find((object) => object.isOverlay() && !!object.rules.crate);
        crate && game.crateGeneratorTrait.pickupCrate(unit, crate, game);
      }
    }
  }

  static tickCrash(unit: JumpjetCrashUnit, _game: unknown, _state: unknown): Vector3 {
    const distance = 2 * unit.rules.jumpjetCrash;
    unit.direction = (unit.direction - 6 + 360) % 360;
    return new Vector3(0, -distance, 0);
  }

  constructor(game: JumpjetGame) {
    ((this.game = game), (this.allowOutOfBounds = true), (this.currentMoveDir = new Vector2()), (this.currentHorizSpeed = 0));
  }

  onNewWaypoint(unit: JumpjetUnit, _waypoint: Vector2, _destination?: Vector2): void {
    ((this.currentMoveDir = FacingUtil.toMapCoords(unit.direction)), (this.cancelDestLeptons = undefined));
  }

  tick(unit: JumpjetUnit, _waypoint: Vector2, destination: Vector2, cancel?: boolean): LocomotorTickResult {
    if (unit.zone !== ZoneType.Air) {
      unit.onBridge = false;
      unit.zone = ZoneType.Air;
      this.game.events.dispatch(new ObjectLiftOffEvent(unit));
    }
    if (cancel) {
      if (!this.cancelDestLeptons) {
        let tile = unit.tile;
        this.game.map.isWithinBounds(tile) || (tile = this.game.map.clampWithinBounds(tile));
        this.cancelDestLeptons = this.computeCancelDest(tile, destination);
      }
      destination = this.cancelDestLeptons;
    }
    const position = unit.position.getMapPosition();
    const target = destination.clone().sub(position);
    const tiles = this.findTilesToCheckForBlockers(unit.tile, position, this.currentMoveDir, target.length());
    let height = tiles
      .map((tile) =>
        tile.z +
        this.game.map
          .getGroundObjectsOnTile(tile)
          .filter((object) => !(object.isDestroyed || (object.isInfantry() && object.stance === StanceType.Paradrop)))
          .reduce((result, object) => Math.max(result, object.tileElevation + object.art.height), 0),
      )
      .reduce((left, right) => Math.max(left, right), 0);
    let clearance = 0;
    (this.lastClearZ === undefined || height - this.lastClearZ > 2) && (clearance = 4);
    let vertical = 0;
    const groundHeight = Coords.tileHeightToWorld(height),
      clearHeight = Coords.tileHeightToWorld(height + clearance),
      currentHeight = unit.position.worldPosition.y,
      targetFacing = FacingUtil.fromMapCoords(target),
      close = target.length() < unit.rules.jumpjetSpeed;
    let turn = 0;
    if (groundHeight <= currentHeight && !close) {
      const result = FacingUtil.tick(unit.direction, targetFacing, unit.rules.jumpjetTurnRate);
      turn = result.delta;
      unit.direction = result.facing;
      this.currentMoveDir.copy(FacingUtil.toMapCoords(unit.direction));
      unit.isVehicle() && (unit.spinVelocity = turn);
    }
    let reachedHeight: boolean,
      done = false,
      horizontal = 0;
    const climb = unit.rules.jumpjetClimb;
    if (currentHeight < clearHeight) {
      vertical = Math.min(climb, clearHeight - currentHeight);
      reachedHeight = false;
      this.currentHorizSpeed = 0;
    } else {
      this.lastClearZ = height;
      const desiredHeight = groundHeight + unit.rules.jumpjetHeight;
      reachedHeight = true;
      if (desiredHeight !== currentHeight) {
        const delta = Math.abs(desiredHeight - currentHeight);
        vertical = Math.sign(desiredHeight - currentHeight) * Math.min(climb, delta);
        reachedHeight = delta <= climb;
      }
      const previousSpeed = this.currentHorizSpeed;
      this.currentHorizSpeed = Math.min(this.currentHorizSpeed + 2, unit.rules.jumpjetSpeed);
      done =
        targetFacing === unit.direction
          ? ((horizontal = Math.min(previousSpeed, target.length())), previousSpeed >= target.length())
          : ((turnCircle =
              previousSpeed || turn
                ? TargetUtil.computeTurnCircle(position, this.currentMoveDir, Math.sign(turn) * unit.rules.jumpjetTurnRate, previousSpeed)
                : undefined) &&
              circleContainsPoint(turnCircle as CircleLike, destination)
                ? ((horizontal = 0), (this.currentHorizSpeed = 0))
                : (horizontal = previousSpeed),
            false);
    }
    const movement = close ? ((done = true), target) : this.currentMoveDir.clone().setLength(horizontal);
    const distance = new Vector3(movement.x, vertical, movement.y);
    unit.moveTrait.velocity.copy(distance);
    return { distance, done: done && reachedHeight };
    var turnCircle: ReturnType<typeof TargetUtil.computeTurnCircle> | undefined;
  }

  findTilesToCheckForBlockers(tile: JumpjetTile, position: Vector2, direction: Vector2, distance: number): JumpjetTile[] {
    let coords = direction.clone().setLength(Math.min(distance, Coords.LEPTONS_PER_TILE)).add(position).multiplyScalar(1 / Coords.LEPTONS_PER_TILE).floor();
    const destination = this.game.map.tiles.getByMapCoords(coords.x, coords.y);
    if (!destination || destination === tile) return [tile];
    const rx = Math.sign(destination.rx - tile.rx),
      ry = Math.sign(destination.ry - tile.ry);
    const tiles = [tile];
    let next: JumpjetTile | undefined;
    rx && ((next = this.game.map.tiles.getByMapCoords(tile.rx + rx, tile.ry)), next && tiles.push(next));
    ry && ((next = this.game.map.tiles.getByMapCoords(tile.rx, tile.ry + ry)), next && tiles.push(next));
    rx && ry && ((next = this.game.map.tiles.getByMapCoords(tile.rx + rx, tile.ry + ry)), next && tiles.push(next));
    return tiles;
  }

  computeCancelDest(tile: JumpjetTile, destination: Vector2): Vector2 {
    const snapped = destination.clone().multiplyScalar(1 / Coords.LEPTONS_PER_TILE).floor().multiplyScalar(Coords.LEPTONS_PER_TILE);
    const offset = destination.clone().sub(snapped);
    return new Vector2(tile.rx, tile.ry).multiplyScalar(Coords.LEPTONS_PER_TILE).add(offset) as Vector2;
  }
}

export const JumpjetLocomotor: typeof i = i;
export type JumpjetLocomotor = InstanceType<typeof i>;
