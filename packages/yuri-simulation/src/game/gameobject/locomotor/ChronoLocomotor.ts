import { Vector2 } from '../../math/Vector2';
import { Vector3 } from '../../math/Vector3';

export type ChronoVector2 = ThreeVector2Like;
export type ChronoVector3 = ThreeVector3Like;
export interface ChronoLocomotorObject {
  position: { getMapPosition(): ChronoVector2 };
  warpedOutTrait: { setTimed(delay: number, fromChronosphere: boolean, game: ChronoLocomotorGame): void };
}
export interface ChronoTickResult {
  distance: ChronoVector3;
  done: boolean;
  isTeleport?: boolean;
}
export interface ChronoLocomotorGame {
  rules: {
    general: {
      chronoTrigger: boolean;
      chronoRangeMinimum: number;
      chronoMinimumDelay: number;
      chronoDistanceFactor: number;
    };
  };
}

class r {
  game: ChronoLocomotorGame;
  ignoresTerrain: boolean;
  distanceToWaypoint: Vector2;

  constructor(e: ChronoLocomotorGame) {
    ((this.game = e), (this.ignoresTerrain = !0), (this.distanceToWaypoint = new Vector2()));
  }
  onNewWaypoint(_e: ChronoLocomotorObject, _t: ChronoVector2): void {}
  tick(e: ChronoLocomotorObject, t: ChronoVector2, _i: unknown, r?: boolean): ChronoTickResult {
    if (r)
      return {
        distance: new Vector3(),
        done: !0,
      };
    this.distanceToWaypoint.copy(t).sub(e.position.getMapPosition());
    let s: number;
    const a = this.game.rules.general;
    return (
      a.chronoTrigger &&
        ((s = this.distanceToWaypoint.length()),
        (s = s < a.chronoRangeMinimum ? a.chronoMinimumDelay : s / a.chronoDistanceFactor),
        e.warpedOutTrait.setTimed(s, !1, this.game)),
      {
        distance: new Vector3(this.distanceToWaypoint.x, 0, this.distanceToWaypoint.y),
        done: !0,
        isTeleport: !0,
      }
    );
  }
}

export const ChronoLocomotor: typeof r = r;
export type ChronoLocomotor = InstanceType<typeof r>;
