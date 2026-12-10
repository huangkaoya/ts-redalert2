import { Coords } from '../../Coords';
import { ZoneType } from '../unit/ZoneType';
import { ObjectLiftOffEvent } from '../../event/ObjectLiftOffEvent';
import { angleDegBetweenVec3, degToRad, radToDeg, rotateVec3Towards } from '../../math/geometry';
import { FacingUtil } from '../unit/FacingUtil';
import { Vector3 } from '../../math/Vector3';
import { Vector2 } from '../../math/Vector2';
import { CubicBezierCurve3 } from '../../math/CubicBezierCurve3';
import { GameMath } from '../../math/GameMath';
import type { GeneralMissileRules } from '../../rules/GeneralRules';

export interface MissileTile {
  rx: number;
  ry: number;
  z: number;
}

export interface MissileBridge {
  tileElevation: number;
}

export type MissileVector = ThreeVector3Like;
export type MissileVector2 = Pick<ThreeVector2Like, 'x' | 'y' | 'length'>;
export type MissileCurve = Pick<ThreeCurve3Like, 'getLength' | 'getPointAt' | 'getTangentAt'>;

export interface MissileWaypoint<Tile extends MissileTile = MissileTile> {
  tile: Tile;
}

export interface MissileGameObject<Tile extends MissileTile = MissileTile> {
  direction: number;
  moveTrait: {
    velocity: {
      copy(vector: MissileVector): unknown;
    };
  };
  onBridge: boolean;
  pitch: number;
  position: {
    worldPosition: MissileVector;
  };
  rules: {
    rot: number;
    speed: number;
  };
  zone: ZoneType;
}

export interface MissileLocomotorGame<Tile extends MissileTile = MissileTile, Object extends MissileGameObject<Tile> = MissileGameObject<Tile>> {
  destroyObject(object: Object): void;
  events: {
    dispatch(event: unknown): void;
  };
  map: {
    isWithinHardBounds(position: MissileVector): boolean;
    tileOccupation: {
      getBridgeOnTile(tile: Tile): MissileBridge | undefined;
    };
  };
}

export interface MissileTickResult {
  distance: MissileVector;
  done: boolean;
}

enum MissileFlightPhase {
  Boost,
  Midcourse,
  Terminal,
}

export class MissileLocomotor<
  Tile extends MissileTile = MissileTile,
  Object extends MissileGameObject<Tile> = MissileGameObject<Tile>,
  Game extends MissileLocomotorGame<Tile, Object> = MissileLocomotorGame<Tile, Object>,
> {
  private flightPhase = MissileFlightPhase.Boost;
  private targetPosition!: MissileVector;
  private cruiseAltitude!: number;
  private currentVelocity: MissileVector | undefined;
  private descentCurve: MissileCurve | undefined;
  private descentTravelled: number | undefined;

  constructor(
    private readonly game: Game,
    private readonly missileRules: GeneralMissileRules,
  ) {}

  selectNextWaypoint(_game: Object, path: MissileWaypoint<Tile>[]): MissileWaypoint<Tile> {
    const waypoint = path[path.length - 1];
    const bridge = this.game.map.tileOccupation.getBridgeOnTile(waypoint.tile);
    const elevation = waypoint.tile.z + (bridge?.tileElevation ?? 0);
    this.targetPosition = Coords.tile3dToWorld(waypoint.tile.rx + 0.5, waypoint.tile.ry + 0.5, elevation);
    this.cruiseAltitude = Coords.tileHeightToWorld(elevation) + this.missileRules.altitude;
    return waypoint;
  }

  onNewWaypoint(_gameObject: Object, _waypoint: MissileWaypoint<Tile>, _destination?: MissileWaypoint<Tile>): void {}

  tick(gameObject: Object, _waypoint?: MissileWaypoint<Tile>, _destination?: MissileWaypoint<Tile>): MissileTickResult {
    const position = gameObject.position.worldPosition.clone();
    const targetDistance = this.targetPosition.clone().sub(position);
    if (gameObject.zone !== ZoneType.Air) {
      gameObject.onBridge = false;
      gameObject.zone = ZoneType.Air;
      this.game.events.dispatch(new ObjectLiftOffEvent(gameObject));
    }
    const speed = this.currentVelocity
      ? Math.min(this.currentVelocity.length() + this.missileRules.acceleration, gameObject.rules.speed)
      : this.initializeVelocity(gameObject, targetDistance);
    this.currentVelocity!.setLength(speed);
    let done = false;
    switch (this.flightPhase) {
      case MissileFlightPhase.Boost:
        if (gameObject.position.worldPosition.y < this.cruiseAltitude) break;
        this.flightPhase = MissileFlightPhase.Midcourse;
      case MissileFlightPhase.Midcourse: {
        const distanceOnGround = new Vector2(targetDistance.x, targetDistance.z).length();
        if (!this.missileRules.lazyCurve) {
          // RocketLocomotion's non-lazy cruise levels the pitch by TurnRate
          // in radians. The aircraft's ROT controls its horizontal heading.
          rotateVec3Towards(
            this.currentVelocity!,
            new Vector3(this.currentVelocity!.x, 0, this.currentVelocity!.z),
            radToDeg(this.missileRules.turnRate),
          );
          if (this.currentVelocity!.y < 1) {
            const velocityLength = this.currentVelocity!.length();
            this.currentVelocity!.y = 0;
            this.currentVelocity!.setLength(velocityLength);
          }
          rotateVec3Towards(this.currentVelocity!, new Vector3(targetDistance.x, this.currentVelocity!.y, targetDistance.z), gameObject.rules.rot);
          gameObject.direction = FacingUtil.fromMapCoords(Coords.vecWorldToGround(this.currentVelocity!));
          gameObject.pitch = Math.sign(this.currentVelocity!.y) * angleDegBetweenVec3(this.currentVelocity!, new Vector3(this.currentVelocity!.x, 0, this.currentVelocity!.z));
          if (distanceOnGround / (position.y - this.targetPosition.y) < 1) this.flightPhase = MissileFlightPhase.Terminal;
          break;
        }
        this.flightPhase = MissileFlightPhase.Terminal;
        const control1 = position.clone().add(this.currentVelocity!.clone().setLength(distanceOnGround / 3 / GameMath.cos(degToRad(gameObject.pitch))));
        const control2 = this.targetPosition.clone().lerp(position, 0.15).setY(control1.y);
        this.descentCurve = new CubicBezierCurve3(position, control1, control2, this.targetPosition);
      }
      case MissileFlightPhase.Terminal: {
        const bodyLength = this.missileRules.bodyLength;
        if (this.missileRules.lazyCurve) {
          const curveLength = this.descentCurve!.getLength();
          this.descentTravelled ??= 0;
          this.descentTravelled += Math.min(speed, curveLength - bodyLength - this.descentTravelled);
          const curvePosition = this.descentCurve!.getPointAt(this.descentTravelled / curveLength);
          const tangent = this.descentCurve!.getTangentAt(this.descentTravelled / curveLength);
          this.currentVelocity!.copy(curvePosition.sub(position));
          const flatTangent = tangent.clone().setY(0);
          gameObject.pitch = Math.sign(tangent.y - flatTangent.y) * angleDegBetweenVec3(flatTangent, tangent);
          done = (this.descentTravelled + bodyLength) / curveLength >= 1;
        } else {
          rotateVec3Towards(this.currentVelocity!, targetDistance, radToDeg(this.missileRules.turnRate));
          gameObject.direction = FacingUtil.fromMapCoords(Coords.vecWorldToGround(this.currentVelocity!));
          gameObject.pitch = Math.sign(this.currentVelocity!.y) * angleDegBetweenVec3(this.currentVelocity!, new Vector3(this.currentVelocity!.x, 0, this.currentVelocity!.z));
          const distanceToTarget = targetDistance.length() - bodyLength;
          if (distanceToTarget < speed || distanceToTarget < 1) {
            // Finish when the nose reaches the destination. BodyLength is
            // measured along the flight direction, not along each world axis.
            this.currentVelocity!.copy(targetDistance).setLength(Math.max(0, distanceToTarget));
            done = true;
          }
        }
        break;
      }
      default:
        throw new Error(`Unhandled flight phase "${this.flightPhase}"`);
    }
    const nextPosition = position.clone().add(this.currentVelocity!);
    if (this.game.map.isWithinHardBounds(nextPosition)) {
      gameObject.moveTrait.velocity.copy(this.currentVelocity!);
      return { distance: this.currentVelocity!, done };
    }
    this.game.destroyObject(gameObject);
    return { done: true, distance: new Vector3() };
  }

  private initializeVelocity(gameObject: Object, targetDistance: MissileVector): number {
    const acceleration = this.missileRules.acceleration;
    if (this.missileRules.lazyCurve) this.currentVelocity = new Vector3(targetDistance.x, 0, targetDistance.z);
    else this.currentVelocity = Coords.vecGroundToWorld(FacingUtil.toMapCoords(gameObject.direction));
    rotateVec3Towards(this.currentVelocity, new Vector3(this.currentVelocity.x, 1e8, this.currentVelocity.z), gameObject.pitch);
    return acceleration;
  }
}
