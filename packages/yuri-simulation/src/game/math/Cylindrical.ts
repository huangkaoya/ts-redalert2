import * as GameMathModule from './GameMath';
import type { GameMathLike } from './GameMath';

const GameMath = GameMathModule.GameMath as GameMathLike;

let __export_Cylindrical: typeof r;
class r extends THREE.Cylindrical {
  setFromVector3(vector: ThreeVector3Like): this {
    return (
      (this.radius = GameMath.sqrt(vector.x * vector.x + vector.z * vector.z)),
      (this.theta = GameMath.atan2(vector.x, vector.z)),
      (this.y = vector.y),
      this
    );
  }
}
__export_Cylindrical = r;
export { __export_Cylindrical as Cylindrical };
