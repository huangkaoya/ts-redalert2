import { FacingUtil } from '../unit/FacingUtil';
import { TurnTask } from '../task/TurnTask';
import { Coords } from '../../Coords';
import { angleDegFromVec2 } from '../../math/geometry';
import { Vector2 } from '../../math/Vector2';
import { Vector3 } from '../../math/Vector3';
import { CurvePath } from '../../math/CurvePath';
import { LineCurve } from '../../math/LineCurve';
import { QuadraticBezierCurve } from '../../math/QuadraticBezierCurve';
import { lerp } from '../../../util/math';

interface DriveTile {
  rx: number;
  ry: number;
}

interface DriveNode {
  tile: DriveTile;
}

interface DriveGame {
  map: {
    terrain: {
      getPassableSpeed(tile: DriveTile, speedType: unknown, infantry: boolean, onBridge: boolean,
        ignoredBlockers?: unknown, ignoreOccupants?: boolean, forceLandSpeed?: number, crushWalls?: boolean, allowOutsidePlayableArea?: boolean): number;
    };
  };
}

interface DriveObject {
  tile: DriveTile;
  onBridge: boolean;
  direction: number;
  spinVelocity: number;
  rules: {
    accelerates: boolean;
    accelerationFactor: number;
    rot: number;
    speedType: unknown;
  };
  position: {
    getMapPosition(): Vector2;
  };
  moveTrait: {
    speedPenalty: number;
    baseSpeed: number;
    lastTileSpeed: number;
    velocity: ThreeVector3Like;
  };
  turretTrait?: {
    desiredFacing: number;
  };
  attackTrait?: {
    currentTarget?: {
      obj?: {
        position: {
          getMapPosition(): Vector2;
        };
      };
    };
  };
  isInfantry(): boolean;
}

enum DriveWaypointType {
  None,
  Start,
  Normal,
  End,
  Single,
}

class i {
  declare game: DriveGame;
  declare hasMomentum: boolean;
  declare moveOnCurve: boolean;
  declare currentSpeed: number;
  declare distanceTravelled: number;
  declare carryOverDistance: number;
  declare currentWaypointType: DriveWaypointType;
  declare initialPosition: Vector2;
  declare totalDistanceToTravel: number;
  declare steerCurve: InstanceType<typeof CurvePath>;
  declare lastPosition: Vector2;

  constructor(game: DriveGame) {
    ((this.game = game),
      (this.hasMomentum = !1),
      (this.moveOnCurve = !1),
      (this.currentSpeed = 0),
      (this.distanceTravelled = 0),
      (this.carryOverDistance = 0),
      (this.currentWaypointType = DriveWaypointType.None));
  }
  selectNextWaypoint(gameObject: DriveObject, path: DriveNode[]): DriveNode {
    if (
      ((this.currentWaypointType =
        this.currentWaypointType && this.currentWaypointType !== DriveWaypointType.End ? DriveWaypointType.Normal : DriveWaypointType.Start),
      (this.initialPosition = gameObject.position.getMapPosition()),
      this.currentWaypointType !== DriveWaypointType.Start ? (gameObject.moveTrait.speedPenalty = 0) : (this.currentSpeed = 0),
      1 < path.length)
    ) {
      const targetNode = path[path.length - 1];
      const nextNode = path[path.length - 2];
      let direction = new Vector2(targetNode.tile.rx - gameObject.tile.rx, targetNode.tile.ry - gameObject.tile.ry);
      let angle = Math.abs(angleDegFromVec2(direction) - angleDegFromVec2(new Vector2(nextNode.tile.rx - targetNode.tile.rx, nextNode.tile.ry - targetNode.tile.ry)));
      if (!Math.abs(FacingUtil.fromMapCoords(direction) - gameObject.direction) && 0 < angle && angle < 90 && this.hasMomentum) {
        ((this.moveOnCurve = !0),
          (this.currentWaypointType =
            2 === path.length ? (this.currentWaypointType === DriveWaypointType.Start ? DriveWaypointType.Single : DriveWaypointType.End) : DriveWaypointType.Normal));
        const initialPosition = this.initialPosition;
        const targetPosition = new Vector2(targetNode.tile.rx + 0.5, targetNode.tile.ry + 0.5).multiplyScalar(Coords.LEPTONS_PER_TILE) as Vector2;
        const nextPosition = new Vector2(nextNode.tile.rx + 0.5, nextNode.tile.ry + 0.5).multiplyScalar(Coords.LEPTONS_PER_TILE) as Vector2;
        const controlPoint = initialPosition.clone().lerp(targetPosition, 0.5);
        const exitPoint = nextPosition.clone().lerp(targetPosition, 0.5);
        return (
          (this.steerCurve = new CurvePath()),
          this.steerCurve.add(new LineCurve(initialPosition, controlPoint)),
          this.steerCurve.add(new QuadraticBezierCurve(controlPoint, targetPosition, exitPoint)),
          this.steerCurve.add(new LineCurve(exitPoint, nextPosition)),
          (this.lastPosition = initialPosition),
          nextNode
        );
      }
    } else this.currentWaypointType = this.currentWaypointType === DriveWaypointType.Start ? DriveWaypointType.Single : DriveWaypointType.End;
    return ((this.hasMomentum = !0), (this.moveOnCurve = !1), path[path.length - 1]);
  }
  onNewWaypoint(gameObject: DriveObject, waypoint: Vector2, targetPosition: Vector2): Array<InstanceType<typeof TurnTask>> | undefined {
    const delta = new Vector2().copy(waypoint).sub(this.initialPosition);
    ((this.distanceTravelled = 0), (this.totalDistanceToTravel = this.moveOnCurve ? this.steerCurve.getLength() : delta.length()));
    const facing = FacingUtil.fromMapCoords(delta);
    if (facing !== gameObject.direction && (this.pointTurretToTarget(gameObject, targetPosition), !this.moveOnCurve))
      return (gameObject.moveTrait.velocity.set(0, 0, 0), [new TurnTask(facing)]);
  }
  tick(gameObject: DriveObject, waypoint: Vector2, targetPosition: Vector2, _cancel?: boolean,
    allowOutsidePlayableArea?: boolean): { distance: Vector3; done: boolean } {
    this.pointTurretToTarget(gameObject, targetPosition);
    let speed = this.currentSpeed;
    let progress: number;
    ((speed = gameObject.rules.accelerates
      ? ((progress = this.distanceTravelled / this.totalDistanceToTravel),
        (this.currentSpeed = this.applyAcceleration(gameObject, speed, gameObject.moveTrait.baseSpeed, progress)))
      : (this.currentSpeed = gameObject.moveTrait.baseSpeed)),
      1 < speed && (speed = Math.floor(speed)));
    let tileSpeed = this.game.map.terrain.getPassableSpeed(
      gameObject.tile,
      gameObject.rules.speedType,
      gameObject.isInfantry(),
      gameObject.onBridge,
      void 0,
      !0,
      undefined,
      false,
      allowOutsidePlayableArea,
    );
    (tileSpeed ? (gameObject.moveTrait.lastTileSpeed = tileSpeed) : (tileSpeed = gameObject.moveTrait.lastTileSpeed || 1),
      (speed *= tileSpeed),
      1 < speed && (speed = Math.floor(speed)),
      this.carryOverDistance && (speed = this.carryOverDistance));
    let distance: ThreeVector2Like;
    const position = gameObject.position.getMapPosition();
    if (this.moveOnCurve) {
      const curveLength = this.steerCurve.getLength();
      const travelled = Math.min(this.distanceTravelled + speed, curveLength);
      ((this.carryOverDistance = Math.max(0, this.distanceTravelled + speed - curveLength)), (this.distanceTravelled = travelled));
      const curvePosition = this.steerCurve.getPointAt(this.distanceTravelled / curveLength);
      const tangent = this.steerCurve.getTangentAt(this.distanceTravelled / curveLength);
      const velocity = tangent.clone().setLength(speed);
      gameObject.moveTrait.velocity.set(velocity.x, 0, velocity.y);
      const { facing, delta } = FacingUtil.tick(gameObject.direction, FacingUtil.fromMapCoords(tangent), gameObject.rules.rot);
      ((gameObject.direction = facing), (gameObject.spinVelocity = delta));
      const lastPosition = this.lastPosition;
      ((this.lastPosition = curvePosition.clone() as Vector2), (distance = curvePosition.sub(lastPosition)));
    } else {
      const remaining = new Vector2().copy(waypoint).sub(position);
      const travelled = Math.min(remaining.length(), speed);
      distance = remaining.clone().setLength(travelled);
      const velocity = distance.clone();
      (this.carryOverDistance && velocity.add(Coords.vecWorldToGround(gameObject.moveTrait.velocity)),
        gameObject.moveTrait.velocity.set(velocity.x, 0, velocity.y),
        (this.distanceTravelled += travelled),
        (this.carryOverDistance = Math.max(0, speed - remaining.length())));
    }
    return {
      distance: new Vector3(distance.x, 0, distance.y),
      done: !distance.length() || !!this.carryOverDistance,
    };
  }
  pointTurretToTarget(gameObject: DriveObject, targetPosition: Vector2): void {
    if (gameObject.turretTrait) {
      gameObject.attackTrait?.currentTarget?.obj && (targetPosition = gameObject.attackTrait.currentTarget.obj.position.getMapPosition());
      const position = gameObject.position.getMapPosition();
      const delta = new Vector2().copy(targetPosition).sub(position);
      delta.length() && (gameObject.turretTrait.desiredFacing = FacingUtil.fromMapCoords(delta));
    }
  }
  applyAcceleration(gameObject: DriveObject, speed: number, baseSpeed: number, progress: number): number {
    if (this.currentWaypointType === DriveWaypointType.Single) return baseSpeed / 2;
    if (this.currentWaypointType !== DriveWaypointType.End) return Math.min(speed + gameObject.rules.accelerationFactor * baseSpeed, baseSpeed);
    return (
      this.moveOnCurve && this.currentWaypointType === DriveWaypointType.End && (progress = progress <= 0.5 ? 0 : 2 * (progress - 0.5)),
      lerp(1, baseSpeed, 1 - progress)
    );
  }
}

export const DriveLocomotor: typeof i = i;
export type DriveLocomotor = InstanceType<typeof i>;
