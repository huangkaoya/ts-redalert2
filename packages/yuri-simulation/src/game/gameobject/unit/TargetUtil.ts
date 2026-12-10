import { degToRad, rotateVec2 } from '../../math/geometry';
import { GameMath } from '../../math/GameMath';
import { Vector3 } from '../../math/Vector3';

export type TargetVector3 = ThreeVector3Like;
export type TargetVector2 = ThreeVector2Like;

class i {
  static computeInterceptPoint(e: TargetVector3, t: number, i: TargetVector3, r: TargetVector3): ThreeVector3Like {
    let s = e.clone().sub(i);
    var a = r.length(),
      n = t * t - a * a,
      o = 2 * s.dot(r),
      a = -s.dot(s);
    if (o * o - 4 * n * a < 0) return new Vector3();
    n = (-o + GameMath.sqrt(o * o - 4 * n * a)) / (2 * n);
    return r.clone().multiplyScalar(n).add(i);
  }
  static computeTurnCircle(e: TargetVector2, t: TargetVector2, i: number, r: number): { center: ThreeVector2Like; radius: number } {
    var s = r / degToRad(Math.abs(i));
    let a = rotateVec2(t.clone(), 90 * -Math.sign(i));
    return { center: isFinite(s) ? a.setLength(s).add(e) : e.clone(), radius: s };
  }
}

export const TargetUtil: typeof i = i;
export type TargetUtil = typeof i;
