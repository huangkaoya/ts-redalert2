import { Coords } from '../../Coords';
import { GameSpeed } from '../../GameSpeed';
import { angleDegBetweenVec2 } from '../../math/geometry';
import { Vector2 } from '../../math/Vector2';
import { Vector3 } from '../../math/Vector3';
import { type HoverRules } from '../../rules/general/HoverRules';
import { FacingUtil } from '../unit/FacingUtil';
import { type Locomotor } from './Locomotor';

interface HoverPathNode {
  tile: {
    rx: number;
    ry: number;
  };
}

interface HoverLocomotorObject {
  tile: HoverPathNode['tile'];
  direction: number;
  rules: { rot: number };
  position: { getMapPosition(): ThreeVector2Like };
  moveTrait: {
    baseSpeed: number;
    velocity: ThreeVector3Like;
  };
}

enum WaypointType {
  None,
  Start,
  Normal,
  End,
  Single,
}

let __export_HoverLocomotor: typeof HoverLocomotor;
class HoverLocomotor implements Locomotor<HoverLocomotorObject, ThreeVector2Like, HoverPathNode> {
  hoverRules: Pick<InstanceType<typeof HoverRules>, 'acceleration' | 'brake'>;
  currentSpeed: number;
  distanceTravelled: number;
  carryOverDistance: number;
  currentWaypointType: WaypointType;
  nextWaypointDir: ThreeVector2Like;
  initialPosition!: ThreeVector2Like;
  totalDistanceToTravel!: number;
  maxSpeed!: number;
  acceleration!: number;
  deceleration!: number;

  constructor(hoverRules: Pick<InstanceType<typeof HoverRules>, 'acceleration' | 'brake'>) {
    ((this.hoverRules = hoverRules),
      (this.currentSpeed = 0),
      (this.distanceTravelled = 0),
      (this.carryOverDistance = 0),
      (this.currentWaypointType = WaypointType.None),
      (this.nextWaypointDir = new Vector2()));
  }

  selectNextWaypoint(gameObject: HoverLocomotorObject, path: HoverPathNode[]): HoverPathNode | undefined {
    let currentWaypoint: HoverPathNode | undefined;
    let nextWaypoint: HoverPathNode | undefined;
    return (
      (this.currentWaypointType =
        this.currentWaypointType && this.currentWaypointType !== WaypointType.End
          ? WaypointType.Normal
          : WaypointType.Start),
      (this.initialPosition = gameObject.position.getMapPosition()),
      this.currentWaypointType === WaypointType.Start && (this.currentSpeed = 0),
      path.length <= 1
        ? ((this.currentWaypointType = this.currentWaypointType === WaypointType.Start ? WaypointType.Single : WaypointType.End),
          (nextWaypoint = path[path.length - 1]) &&
            this.nextWaypointDir.set(nextWaypoint.tile.rx - gameObject.tile.rx, nextWaypoint.tile.ry - gameObject.tile.ry))
        : ((currentWaypoint = path[path.length - 1]),
          (nextWaypoint = path[path.length - 2]),
          this.nextWaypointDir.set(nextWaypoint.tile.rx - currentWaypoint.tile.rx, nextWaypoint.tile.ry - currentWaypoint.tile.ry)),
      path[path.length - 1]
    );
  }

  onNewWaypoint(gameObject: HoverLocomotorObject, waypoint: ThreeVector2Like): void {
    const distanceToWaypoint = new Vector2().copy(waypoint).sub(this.initialPosition);
    ((this.distanceTravelled = 0), (this.totalDistanceToTravel = distanceToWaypoint.length()));
    let duration = (this.maxSpeed = gameObject.moveTrait.baseSpeed);
    let tickDuration = 60 * this.hoverRules.acceleration * GameSpeed.BASE_TICKS_PER_SECOND;
    this.acceleration = duration / tickDuration;
    tickDuration = 60 * this.hoverRules.brake * GameSpeed.BASE_TICKS_PER_SECOND;
    this.deceleration = duration / tickDuration;
  }

  tick(gameObject: HoverLocomotorObject, waypoint: ThreeVector2Like) {
    let currentPosition = gameObject.position.getMapPosition();
    const distanceToWaypoint = waypoint.clone().sub(currentPosition);
    const waypointDistance = distanceToWaypoint.length();
    let speed = this.maxSpeed;
    this.currentWaypointType === WaypointType.Single
      ? (this.currentSpeed = speed / 2)
      : this.currentWaypointType === WaypointType.End
        ? ((speed = this.computeBrakeDistance(this.currentSpeed, this.deceleration)),
          this.totalDistanceToTravel - this.distanceTravelled <= speed &&
            (this.currentSpeed = Math.max(1, this.currentSpeed - this.deceleration)))
        : (this.currentSpeed = Math.min(this.currentSpeed + this.acceleration, speed));
    let desiredFacing = FacingUtil.fromMapCoords(distanceToWaypoint);
    const nextWaypointFacing = FacingUtil.fromMapCoords(this.nextWaypointDir);
    let targetFacing = desiredFacing;
    let turnRate = gameObject.rules.rot;
    let turnAngle: number;
    let rawTurnAngle: number;
    this.currentWaypointType === WaypointType.Normal &&
      desiredFacing !== nextWaypointFacing &&
      ((turnAngle =
        (rawTurnAngle = angleDegBetweenVec2(this.nextWaypointDir, FacingUtil.toMapCoords(gameObject.direction))) /
        turnRate),
      (turnAngle = Math.max(this.currentSpeed * turnAngle, this.totalDistanceToTravel)),
      this.totalDistanceToTravel - this.distanceTravelled <= turnAngle &&
        ((targetFacing = nextWaypointFacing),
        (turnRate = rawTurnAngle / ((this.totalDistanceToTravel - this.distanceTravelled) / this.currentSpeed))));
    const facing = FacingUtil.tick(gameObject.direction, targetFacing, turnRate).facing;
    gameObject.direction = facing;
    speed = this.currentSpeed;
    this.carryOverDistance && (speed = this.carryOverDistance);
    const distanceThisTick = Math.min(speed, waypointDistance);
    const distance = distanceToWaypoint.clone().setLength(distanceThisTick);
    const velocity = distance.clone();
    return (
      this.carryOverDistance && velocity.add(Coords.vecWorldToGround(gameObject.moveTrait.velocity)),
      gameObject.moveTrait.velocity.set(velocity.x, 0, velocity.y),
      (this.distanceTravelled += distanceThisTick),
      (this.carryOverDistance = Math.max(0, speed - waypointDistance)),
      {
        distance: new Vector3(distance.x, 0, distance.y),
        done: !distance.length() || !!this.carryOverDistance,
      }
    );
  }

  computeBrakeDistance(speed: number, deceleration: number): number {
    const ticks = speed / deceleration;
    return Math.max(0, speed * ticks - (deceleration * ticks * ticks) / 2);
  }
}
__export_HoverLocomotor = HoverLocomotor;
export { __export_HoverLocomotor as HoverLocomotor };
