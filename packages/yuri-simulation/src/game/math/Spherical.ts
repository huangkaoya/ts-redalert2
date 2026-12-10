import { clamp } from '../../util/math';
import * as GameMathModule from './GameMath';
import type { GameMathLike } from './GameMath';

const GameMath = GameMathModule.GameMath as GameMathLike;

let __export_Spherical: typeof s;
class s extends THREE.Spherical {
  setFromVector3(vector: ThreeVector3Like): this {
    return (
      (this.radius = vector.length()),
      0 === this.radius
        ? ((this.theta = 0), (this.phi = 0))
        : ((this.theta = GameMath.atan2(vector.x, vector.z)), (this.phi = GameMath.acos(clamp(vector.y / this.radius, -1, 1)))),
      this
    );
  }
}
__export_Spherical = s;
export { __export_Spherical as Spherical };
