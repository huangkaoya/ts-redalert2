import { Coords } from '../../Coords';
import { FacingUtil } from '../unit/FacingUtil';
import { TargetUtil } from '../unit/TargetUtil';
import { circleContainsPoint } from '../../../util/geometry';
import { ZoneType } from '../unit/ZoneType';
import { ObjectLiftOffEvent } from '../../event/ObjectLiftOffEvent';
import { ObjectLandEvent } from '../../event/ObjectLandEvent';
import { SpeedType } from '../../type/SpeedType';
import { MoveToDockTask } from '../task/MoveToDockTask';
import type { DockTarget, DockTile, DockTraitLike, MoveToDockGame } from '../task/MoveToDockTaskTypes';
import { NotifyTick } from '../trait/interface/NotifyTick';
import { Vector2 } from '../../math/Vector2';
import { Vector3 } from '../../math/Vector3';
import { lerp } from '../../../util/math';
import { GameMath } from '../../math/GameMath';
import type { Locomotor, LocomotorTickResult } from './Locomotor';
import type {
  AirLocomotorBridge,
  AirLocomotorTile,
  WingedCrashGame,
  WingedCrashState,
  WingedCrashUnit,
  WingedStationaryAirport,
  WingedStationaryGame,
  WingedStationaryUnit,
} from './AirLocomotorStaticsTypes';
import type { MoveGame, WingedTickStationaryUnit } from '../trait/MoveTrait';
import type { CircleLike } from '../../../util/geometry';

enum ManeuverType {
  None = 0,
  CircleStrafe = 1,
  HoverStrafe = 2,
}

type WingedTile = AirLocomotorTile & DockTile;
type WingedBridge = AirLocomotorBridge;

interface WingedDockTrait extends DockTraitLike {
  getAvailableDockCount(): number;
  isDocked(unit: object): boolean;
}

/** Airport / dock target — extends {@link DockTarget} for MoveToDockTask. */
interface WingedAirport extends DockTarget, WingedStationaryAirport {
  airSpawnTrait: { storeAircraft(unit: WingedUnit, game: WingedGame): void };
  dockTrait?: WingedDockTrait;
  tile: WingedTile;
}

interface WingedUnit extends WingedStationaryUnit, WingedCrashUnit {
  airportBoundTrait?: {
    preferredAirport?: WingedAirport;
    findAvailableAirport(unit: WingedUnit): WingedAirport | undefined;
  };
  attackTrait?: { currentTarget?: { getWorldCoords(): Vector3 } };
  isAircraft(): boolean;
  isInfantry(): boolean;
  isSpawned: boolean;
  moveTrait: WingedStationaryUnit['moveTrait'] & {
    lastMoveResult: number | undefined;
    velocity: ThreeVector3Like;
  };
  owner: object;
  position: WingedStationaryUnit['position'] & {
    getMapPosition(): Vector2;
  };
  rules: WingedStationaryUnit['rules'] & {
    movementZone?: unknown;
    pitchAngle: number;
    speed: number;
    speedType?: unknown;
  };
  spawnLinkTrait?: { getParent(): WingedAirport | undefined };
  tile: WingedTile;
  tileElevation: number;
  unitOrderTrait: WingedStationaryUnit['unitOrderTrait'] & {
    [notification: symbol]: ((unit: WingedUnit, game: WingedGame) => void) | undefined;
  };
}

/** Extends MoveToDock + stationary/crash static surfaces. */
interface WingedGame extends MoveToDockGame, WingedStationaryGame, WingedCrashGame {
  map: MoveToDockGame['map'] & WingedStationaryGame['map'] & {
    clampWithinBounds(tile: WingedTile): WingedTile;
    getGroundObjectsOnTile(tile: WingedTile): Array<{ isOverlay(): boolean; rules?: { crate?: boolean } }>;
    isWithinBounds(tile: WingedTile): boolean;
    terrain: MoveToDockGame['map']['terrain'] & WingedStationaryGame['map']['terrain'] & {
      findObstacles(node: { tile: WingedTile; onBridge: WingedBridge | undefined }, unit: WingedUnit): unknown[];
    };
    tileOccupation: MoveToDockGame['map']['tileOccupation'] & WingedStationaryGame['map']['tileOccupation'];
  };
}

class i implements Locomotor<WingedUnit, Vector2, unknown> {
  declare game: WingedGame;
  declare allowOutOfBounds: boolean;
  declare lastDestLeptons: Vector2;
  declare currentMoveDir: Vector2;
  declare currentHorizSpeed: number;
  declare maneuverType: ManeuverType;
  declare deceleratingToTurn: boolean;
  declare cancelDestLeptons: Vector2 | undefined;
  declare thrustFacing: number | undefined;

  /**
   * Stationary tick for {@link WingedTickStationaryUnit} (Aircraft + Aircraft locomotor).
   * Baseline-aligned: crashableTrait / land-parent fields are required on the narrowed host.
   */
  static tickStationary(unit: WingedTickStationaryUnit, game: MoveGame): void {
    if (unit.zone === ZoneType.Air) {
      let bridge = unit.tile.onBridgeLandType ? game.map.tileOccupation.getBridgeOnTile(unit.tile) : undefined;
      let canLand = unit.rules.landable && !unit.unitOrderTrait.getCurrentTask()?.preventLanding;
      const parent = unit.spawnLinkTrait?.getParent();
      canLand && parent
        ? (canLand = !(((!parent.isUnit() || !parent.onBridge) && bridge) || parent.tile !== unit.tile))
        : canLand &&
          !unit.airportBoundTrait &&
          (canLand =
            game.map.getTileZone(unit.tile) !== ZoneType.Water &&
            0 < game.map.terrain.getPassableSpeed(unit.tile, SpeedType.Foot, true, !!unit.tile.onBridgeLandType) &&
            game.map.terrain.findObstacles({ tile: unit.tile, onBridge: bridge }, unit).length === 0);
      let targetHeight: number;
      if (canLand) {
        let dockTrait = unit.airportBoundTrait?.preferredAirport?.dockTrait;
        const dockedOrReserved = dockTrait?.isDocked(unit) || dockTrait?.hasReservedDockForUnit(unit);
        if (!unit.airportBoundTrait || dockedOrReserved) {
          const desiredFacing = dockedOrReserved ? 0 : 270;
          if (unit.direction !== desiredFacing) return void (unit.direction = FacingUtil.tick(unit.direction, desiredFacing, unit.rules.rot).facing);
        }
        if (unit.airportBoundTrait) {
          let airport = unit.airportBoundTrait.preferredAirport;
          if (!airport?.dockTrait?.isDocked(unit))
            return (
              airport?.dockTrait?.getAvailableDockCount() ||
                ((airport = unit.airportBoundTrait.findAvailableAirport(unit)),
                (unit.airportBoundTrait.preferredAirport = airport),
                airport && ((dockTrait = airport.dockTrait), dockTrait && dockTrait.reserveDockAt(unit, dockTrait.getFirstAvailableDockNumber()))),
              void (airport
                ? (unit.unitOrderTrait.addTask(new MoveToDockTask(game, airport)),
                  unit.unitOrderTrait[NotifyTick.onTick]?.(unit, game))
                : unit.crashableTrait.crash(undefined))
            );
        }
        const elevation = parent ? parent.tile.z + parent.tileElevation : unit.tile.z + (bridge?.tileElevation ?? 0);
        targetHeight = Coords.tileHeightToWorld(elevation);
      } else {
        const elevation = unit.tile.z + (bridge?.tileElevation ?? 0);
        const flightLevel = unit.rules.flightLevel ?? game.rules.general.flightLevel;
        targetHeight = Coords.tileHeightToWorld(elevation) + flightLevel;
      }
      const currentHeight = unit.position.worldPosition.y;
      targetHeight !== currentHeight
        ? ((constDistance = Math.abs(targetHeight - currentHeight)),
          (verticalDistance = Math.sign(targetHeight - currentHeight) * Math.min(30, constDistance)),
          (previousElevation = unit.tileElevation),
          unit.position.moveByLeptons3(new Vector3(0, verticalDistance, 0)),
          unit.moveTrait.handleElevationChange(previousElevation, game))
        : canLand &&
          ((unit.zone = ZoneType.Ground),
          parent ? parent.airSpawnTrait.storeAircraft(unit, game) : (unit.onBridge = !!bridge),
          game.events.dispatch(new ObjectLandEvent(unit)),
          (crate = game.map.tileOccupation.getGroundObjectsOnTile(unit.tile).find((object) => object.isOverlay() && !!object.rules.crate)) && game.crateGeneratorTrait.pickupCrate(unit, crate, game));
    }
    var constDistance: number;
    var verticalDistance: number;
    var previousElevation: number;
    var crate: { isOverlay(): boolean; rules?: { crate?: boolean } } | undefined;
  }

  static tickCrash(object: WingedCrashUnit, game: WingedCrashGame, state: WingedCrashState): Vector3 {
    (state.rollDelta ?? (state.rollDelta = game.generateRandomInt(-15, 15)),
      state.pitchDelta ?? (state.pitchDelta = game.generateRandomInt(0, 15)),
      (object.roll += state.rollDelta),
      (object.pitch += state.pitchDelta));
    const groundVelocity = Coords.vecWorldToGround(object.moveTrait.velocity);
    return new Vector3(groundVelocity.x, -30, groundVelocity.y);
  }

  constructor(game: WingedGame) {
    ((this.game = game),
      (this.allowOutOfBounds = true),
      (this.lastDestLeptons = new Vector2()),
      (this.currentMoveDir = new Vector2()),
      (this.currentHorizSpeed = 0),
      (this.maneuverType = ManeuverType.None),
      (this.deceleratingToTurn = false));
  }

  onNewWaypoint(unit: WingedUnit, _waypoint: Vector2, _destination?: Vector2): void {
    ((this.currentHorizSpeed = Coords.vecWorldToGround(unit.moveTrait.velocity).length()), (this.cancelDestLeptons = undefined));
  }

  tick(unit: WingedUnit, _waypoint: Vector2, destination: Vector2, cancel?: boolean): LocomotorTickResult {
    if (cancel) {
      if (!this.cancelDestLeptons) {
        let tile = unit.tile;
        (this.game.map.isWithinBounds(tile) || (tile = this.game.map.clampWithinBounds(tile)), (this.cancelDestLeptons = this.computeCancelDest(tile, destination)));
      }
      destination = this.cancelDestLeptons;
    }
    const position = unit.position.getMapPosition();
    const targetOffset = destination.clone().sub(position);
    let targetDistance = targetOffset.length();
    (this.lastDestLeptons.equals(destination) ||
      (this.lastDestLeptons.copy(destination),
      cancel
        ? (this.maneuverType = ManeuverType.HoverStrafe)
        : unit.zone === ZoneType.Air && this.currentHorizSpeed < 5
          ? (this.maneuverType = targetDistance > Coords.LEPTONS_PER_TILE ? ManeuverType.CircleStrafe : ManeuverType.HoverStrafe)
          : (this.maneuverType = ManeuverType.None),
      (this.deceleratingToTurn = false)),
      unit.zone !== ZoneType.Air && ((unit.onBridge = false), (unit.zone = ZoneType.Air), this.game.events.dispatch(new ObjectLiftOffEvent(unit))));
    let bridge = unit.tile.onBridgeLandType ? this.game.map.tileOccupation.getBridgeOnTile(unit.tile) : undefined;
    const elevation = unit.tile.z + (bridge?.tileElevation ?? 0);
    const flightLevel = unit.rules.flightLevel ?? this.game.rules.general.flightLevel;
    const desiredHeight = Coords.tileHeightToWorld(elevation) + flightLevel;
    const currentHeight = unit.position.worldPosition.y;
    const targetFacing = FacingUtil.fromMapCoords(targetOffset);
    unit.direction === targetFacing && this.maneuverType === ManeuverType.None && targetDistance <= Coords.LEPTONS_PER_TILE
      ? (this.maneuverType = ManeuverType.HoverStrafe)
      : unit.direction === targetFacing && this.maneuverType === ManeuverType.CircleStrafe && (this.maneuverType = ManeuverType.None);
    let desiredDirection: number;
    switch (this.maneuverType) {
      case ManeuverType.HoverStrafe:
        desiredDirection = unit.attackTrait?.currentTarget
          ? FacingUtil.fromMapCoords(Coords.vecWorldToGround(unit.attackTrait.currentTarget.getWorldCoords()).sub(position))
          : unit.airportBoundTrait?.preferredAirport?.dockTrait?.hasReservedDockForUnit(unit)
            ? 0
            : 270;
        break;
      case ManeuverType.CircleStrafe:
      case ManeuverType.None:
        desiredDirection = targetFacing;
        break;
      default:
        throw new Error('Unknown maneuver type "' + this.maneuverType);
    }
    let { facing, delta } = FacingUtil.tick(unit.direction, desiredDirection, unit.rules.rot);
    ((unit.direction = facing), (unit.roll = Math.sign(delta) * unit.rules.pitchAngle));
    let movementFacing: number;
    switch (this.maneuverType) {
      case ManeuverType.HoverStrafe: movementFacing = targetFacing; break;
      case ManeuverType.CircleStrafe: movementFacing = (facing - 90 * Math.sign(delta) + 360) % 360; break;
      case ManeuverType.None: movementFacing = facing; break;
      default: throw new Error('Unknown maneuver type "' + this.maneuverType);
    }
    this.thrustFacing === undefined && (this.thrustFacing = movementFacing);
    let thrustTurnRate = 5 < this.currentHorizSpeed ? unit.rules.rot : Number.POSITIVE_INFINITY;
    ({ facing, delta: thrustTurnRate } = FacingUtil.tick(this.thrustFacing, movementFacing, thrustTurnRate));
    ((this.thrustFacing = facing), this.currentMoveDir.copy(FacingUtil.toMapCoords(this.thrustFacing)));
    let done = false;
    let verticalDistance = 0;
    let horizontalDistance = 0;
    let reachedHeight = true;
    desiredHeight !== currentHeight && ((heightDifference = Math.abs(desiredHeight - currentHeight)), (verticalDistance = Math.sign(desiredHeight - currentHeight) * Math.min(30, heightDifference)), (reachedHeight = heightDifference <= 30));
    let maxSpeed = unit.rules.speed;
    (targetDistance <= Coords.LEPTONS_PER_TILE && this.maneuverType !== ManeuverType.CircleStrafe && (maxSpeed = lerp(1, maxSpeed / 2, GameMath.sqrt(targetDistance / Coords.LEPTONS_PER_TILE))),
      this.deceleratingToTurn ? (this.currentHorizSpeed = Math.max(0, this.currentHorizSpeed - 2)) : (this.currentHorizSpeed = Math.min(this.currentHorizSpeed + 2, maxSpeed)));
    const speed = this.currentHorizSpeed;
    ((this.deceleratingToTurn = false),
      (done = thrustTurnRate
        ? ((turnCircle = speed || thrustTurnRate ? TargetUtil.computeTurnCircle(position, this.currentMoveDir, Math.sign(thrustTurnRate) * unit.rules.rot, speed) : undefined),
          (speed !== 0 && !circleContainsPoint(turnCircle as CircleLike, destination)) ||
            (this.maneuverType === ManeuverType.HoverStrafe || targetDistance > Coords.LEPTONS_PER_TILE
              ? (this.deceleratingToTurn = true)
              : this.maneuverType === ManeuverType.None && (this.maneuverType = ManeuverType.HoverStrafe)),
          (horizontalDistance = speed),
          false)
        : ((horizontalDistance = Math.min(speed, targetDistance)), (targetDistance <= speed))));
    const movement = targetDistance < 1 ? ((done = true), targetOffset) : done ? targetOffset : this.currentMoveDir.clone().setLength(horizontalDistance);
    const distance = new Vector3(movement.x, verticalDistance, movement.y);
    const velocity = distance.clone();
    return (unit.moveTrait.velocity.copy(velocity), { distance, done: done && reachedHeight });
    var heightDifference: number;
    var turnCircle: ReturnType<typeof TargetUtil.computeTurnCircle> | undefined;
  }

  computeCancelDest(tile: WingedTile, destination: Vector2): Vector2 {
    const snappedDestination = destination.clone().multiplyScalar(1 / Coords.LEPTONS_PER_TILE).floor().multiplyScalar(Coords.LEPTONS_PER_TILE);
    const offset = destination.clone().sub(snappedDestination);
    return new Vector2(tile.rx, tile.ry).multiplyScalar(Coords.LEPTONS_PER_TILE).add(offset) as Vector2;
  }
}

export const WingedLocomotor: typeof i = i;
export type WingedLocomotor = InstanceType<typeof i>;
