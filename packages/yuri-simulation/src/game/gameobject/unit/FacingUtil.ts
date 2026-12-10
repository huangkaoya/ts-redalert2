import { Vector2 } from '../../math/Vector2';
import { angleDegFromVec2, rotateVec2 } from '../../math/geometry';

export interface FacingTickResult {
  facing: number;
  delta: number;
}

export interface FacingUtilLike {
  tick(currentFacing: number, targetFacing: number, maxDelta: number): FacingTickResult;
}

/** Map-facing input: only `angle()` is read by {@link FacingUtil.fromMapCoords}. */
export type FacingVector = Pick<ThreeVector2Like, 'angle'>;

class s {
  static tick(e: number, t: number, i: number): FacingTickResult {
    if (e === t)
      return {
        facing: e,
        delta: 0,
      };
    let r = (e - t + 360) % 360, n = (t - e + 360) % 360;
    if (Math.min(r, n) < i)
      return {
        facing: t,
        delta: 0,
      };
    r = (n <= r ? 1 : -1) * i;
    return {
      facing: (e + r + 360) % 360,
      delta: r,
    };
  }
  static fromMapCoords(e: FacingVector): number {
    return (-angleDegFromVec2(e) - 90 + 720) % 360;
  }
  static toMapCoords(e: number): Vector2 & { multiplyScalar(scalar: number): Vector2 } {
    return rotateVec2(new Vector2(1e3, 0), s.toWorldDeg(e)).round().normalize() as Vector2 & {
      multiplyScalar(scalar: number): Vector2;
    };
  }
  static toWorldDeg(e: number): number {
    return -(e + 90);
  }
}

export const FacingUtil: typeof s = s;
export type FacingUtil = typeof s;
