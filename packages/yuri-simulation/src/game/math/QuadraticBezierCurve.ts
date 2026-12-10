import * as Vector2Module from './Vector2';
import type { Vector2 as Vector2Like } from './Vector2';

const Vector2 = Vector2Module.Vector2 as new () => Vector2Like;

let __export_QuadraticBezierCurve: typeof i;
class i extends THREE.QuadraticBezierCurve {
  constructor(start?: ThreeVector2Like, control?: ThreeVector2Like, end?: ThreeVector2Like) {
    super(start || new Vector2(), control || new Vector2(), end || new Vector2());
  }
  getPoint(time: number, target?: ThreeVector2Like): ThreeVector2Like {
    return super.getPoint(time, target || new Vector2());
  }
}
__export_QuadraticBezierCurve = i;
export { __export_QuadraticBezierCurve as QuadraticBezierCurve };
