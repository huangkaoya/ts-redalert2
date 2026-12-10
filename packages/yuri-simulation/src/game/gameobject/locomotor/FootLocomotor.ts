import { Vector2 } from '../../math/Vector2';
import { Vector3 } from '../../math/Vector3';
import { StanceType } from '../infantry/StanceType';
import { FacingUtil } from '../unit/FacingUtil';

interface FootLocomotorGame {
  map: {
    terrain: {
      getPassableSpeed(tile: unknown, speedType: unknown, infantry: boolean, onBridge: boolean,
        ignoredBlockers: undefined, ignoreOccupants: boolean, forceLandSpeed?: number, crushWalls?: boolean, allowOutsidePlayableArea?: boolean): number;
    };
  };
}

interface FootLocomotorObject {
  tile: unknown;
  direction: number;
  stance: StanceType;
  isPanicked: boolean;
  onBridge: boolean;
  art: { crawls: boolean };
  rules: { speedType: unknown };
  position: { getMapPosition(): ThreeVector2Like };
  moveTrait: {
    baseSpeed: number;
    lastTileSpeed: number;
    velocity: { set(x: number, y: number, z: number): void };
  };
  isInfantry(): boolean;
}

interface FootLocomotorTickResult {
  distance: ThreeVector3Like;
  done: boolean;
}

class s {
  game: FootLocomotorGame;
  currentMoveDirection: Vector2;
  distanceToWaypoint: Vector2;
  endPauseFrames: number;

  constructor(e: FootLocomotorGame) {
    ((this.game = e),
      (this.currentMoveDirection = new Vector2()),
      (this.distanceToWaypoint = new Vector2()),
      (this.endPauseFrames = 0));
  }
  onNewWaypoint(e: FootLocomotorObject, t: ThreeVector2Like): void {
    this.currentMoveDirection.copy(t).sub(e.position.getMapPosition());
    var i = FacingUtil.fromMapCoords(this.currentMoveDirection);
    (i !== e.direction && (e.direction = i), (this.endPauseFrames = 1));
  }
  onWaypointUpdate(e: FootLocomotorObject, t: ThreeVector2Like): void {
    this.onNewWaypoint(e, t);
  }
  tick(e: FootLocomotorObject, t: ThreeVector2Like, i: ThreeVector2Like, _cancel?: boolean,
    allowOutsidePlayableArea?: boolean): FootLocomotorTickResult {
    let r = e.moveTrait.baseSpeed;
    ((r = Math.floor(r)), e.stance === StanceType.Prone && (r *= e.art.crawls ? 0.5 : 2), e.isPanicked && (r *= 2));
    let s = this.game.map.terrain.getPassableSpeed(e.tile, e.rules.speedType, e.isInfantry(), e.onBridge,
      undefined, true, undefined, false, allowOutsidePlayableArea);
    (s ? (e.moveTrait.lastTileSpeed = s) : (s = e.moveTrait.lastTileSpeed || 1),
      (r *= s),
      (r = Math.floor(r)),
      this.distanceToWaypoint.copy(t).sub(e.position.getMapPosition()));
    let a = this.distanceToWaypoint.clone().setLength(r);
    (a.length() || t.equals(i)) && e.moveTrait.velocity.set(a.x, 0, a.y);
    var n = Math.min(this.distanceToWaypoint.length(), r),
      o = !n && 0 < this.endPauseFrames--;
    return (
      this.distanceToWaypoint.setLength(n),
      {
        distance: new Vector3(this.distanceToWaypoint.x, 0, this.distanceToWaypoint.y),
        done: !this.distanceToWaypoint.length() && !o,
      }
    );
  }
}

export const FootLocomotor: typeof s = s;
export type FootLocomotor = InstanceType<typeof s>;
