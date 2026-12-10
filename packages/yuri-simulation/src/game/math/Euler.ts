import { clamp } from '../../util/math';
import { GameMath } from './GameMath';
import { Quaternion } from './Quaternion';
import { Vector3 } from './Vector3';
import type { RotationMatrix } from './MatrixTypes';

class EulerImpl extends THREE.Euler {
  constructor(...args: ConstructorParameters<typeof THREE.Euler>) {
    (super(...args), (this.isEuler = !0));
  }

  setFromRotationMatrix(matrix: RotationMatrix, order?: string, update?: boolean): this {
    const elements = matrix.elements;
    const m11 = elements[0];
    const m12 = elements[4];
    const m13 = elements[8];
    const m21 = elements[1];
    const m22 = elements[5];
    const m23 = elements[9];
    const m31 = elements[2];
    const m32 = elements[6];
    const m33 = elements[10];
    return (
      'XYZ' === (order = order || this._order)
        ? ((this._y = GameMath.asin(clamp(m13, -1, 1))),
          Math.abs(m13) < 0.99999
            ? ((this._x = GameMath.atan2(-m23, m33)), (this._z = GameMath.atan2(-m12, m11)))
            : ((this._x = GameMath.atan2(m32, m22)), (this._z = 0)))
        : 'YXZ' === order
          ? ((this._x = GameMath.asin(-clamp(m23, -1, 1))),
            Math.abs(m23) < 0.99999
              ? ((this._y = GameMath.atan2(m13, m33)), (this._z = GameMath.atan2(m21, m22)))
              : ((this._y = GameMath.atan2(-m31, m11)), (this._z = 0)))
          : 'ZXY' === order
            ? ((this._x = GameMath.asin(clamp(m32, -1, 1))),
              Math.abs(m32) < 0.99999
                ? ((this._y = GameMath.atan2(-m31, m33)), (this._z = GameMath.atan2(-m12, m22)))
                : ((this._y = 0), (this._z = GameMath.atan2(m21, m11))))
            : 'ZYX' === order
              ? ((this._y = GameMath.asin(-clamp(m31, -1, 1))),
                Math.abs(m31) < 0.99999
                  ? ((this._x = GameMath.atan2(m32, m33)), (this._z = GameMath.atan2(m21, m11)))
                  : ((this._x = 0), (this._z = GameMath.atan2(-m12, m22))))
              : 'YZX' === order
                ? ((this._z = GameMath.asin(clamp(m21, -1, 1))),
                  Math.abs(m21) < 0.99999
                    ? ((this._x = GameMath.atan2(-m23, m22)), (this._y = GameMath.atan2(-m31, m11)))
                    : ((this._x = 0), (this._y = GameMath.atan2(m13, m33))))
                : 'XZY' === order
                  ? ((this._z = GameMath.asin(-clamp(m12, -1, 1))),
                    Math.abs(m12) < 0.99999
                      ? ((this._x = GameMath.atan2(m32, m22)), (this._y = GameMath.atan2(m13, m11)))
                      : ((this._x = GameMath.atan2(-m23, m33)), (this._y = 0)))
                  : console.warn('THREE.Euler: .setFromRotationMatrix() given unsupported order: ' + order),
      (this._order = order),
      !1 !== update && this.onChangeCallback(),
      this
    );
  }

  reorder(order: string): this {
    return (quaternion.setFromEuler(this), this.setFromQuaternion(quaternion, order) as this);
  }

  toVector3(target?: ThreeVector3Like): ThreeVector3Like {
    return target ? target.set(this._x, this._y, this._z) : new Vector3(this._x, this._y, this._z);
  }
}
const quaternion = new Quaternion();
export const Euler: typeof EulerImpl = EulerImpl;
export type Euler = EulerImpl;
