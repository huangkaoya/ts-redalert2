import { GameMath } from './GameMath';
import type { RotationMatrix } from './MatrixTypes';

let __export_Quaternion: typeof i;
class i extends THREE.Quaternion {
  setFromEuler(euler: ThreeEulerLike, update?: boolean): this {
    if (!euler || !euler.isEuler)
      throw new Error('THREE.Quaternion: .setFromEuler() now expects an Euler rotation rather than a Vector3 and order.');
    let x = euler.x;
    let y = euler.y;
    let z = euler.z;
    const order = euler.order;
    const c1 = GameMath.cos(x / 2);
    const c2 = GameMath.cos(y / 2);
    const c3 = GameMath.cos(z / 2);
    x = GameMath.sin(x / 2);
    y = GameMath.sin(y / 2);
    z = GameMath.sin(z / 2);
    return (
      'XYZ' === order
        ? ((this._x = x * c2 * c3 + c1 * y * z),
          (this._y = c1 * y * c3 - x * c2 * z),
          (this._z = c1 * c2 * z + x * y * c3),
          (this._w = c1 * c2 * c3 - x * y * z))
        : 'YXZ' === order
          ? ((this._x = x * c2 * c3 + c1 * y * z),
            (this._y = c1 * y * c3 - x * c2 * z),
            (this._z = c1 * c2 * z - x * y * c3),
            (this._w = c1 * c2 * c3 + x * y * z))
          : 'ZXY' === order
            ? ((this._x = x * c2 * c3 - c1 * y * z),
              (this._y = c1 * y * c3 + x * c2 * z),
              (this._z = c1 * c2 * z + x * y * c3),
              (this._w = c1 * c2 * c3 - x * y * z))
            : 'ZYX' === order
              ? ((this._x = x * c2 * c3 - c1 * y * z),
                (this._y = c1 * y * c3 + x * c2 * z),
                (this._z = c1 * c2 * z - x * y * c3),
                (this._w = c1 * c2 * c3 + x * y * z))
              : 'YZX' === order
                ? ((this._x = x * c2 * c3 + c1 * y * z),
                  (this._y = c1 * y * c3 + x * c2 * z),
                  (this._z = c1 * c2 * z - x * y * c3),
                  (this._w = c1 * c2 * c3 - x * y * z))
                : 'XZY' === order &&
                  ((this._x = x * c2 * c3 - c1 * y * z),
                  (this._y = c1 * y * c3 - x * c2 * z),
                  (this._z = c1 * c2 * z + x * y * c3),
                  (this._w = c1 * c2 * c3 + x * y * z)),
      !1 !== update && this.onChangeCallback(),
      this
    );
  }

  setFromAxisAngle(axis: ThreeVector3Like, angle: number): this {
    const halfAngle = angle / 2;
    const sine = GameMath.sin(halfAngle);
    return (
      (this._x = axis.x * sine),
      (this._y = axis.y * sine),
      (this._z = axis.z * sine),
      (this._w = GameMath.cos(halfAngle)),
      this.onChangeCallback(),
      this
    );
  }

  setFromRotationMatrix(matrix: RotationMatrix): this {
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
    const trace = m11 + m22 + m33;
    let scale: number;
    return (
      0 < trace
        ? ((scale = 0.5 / GameMath.sqrt(trace + 1)),
          (this._w = 0.25 / scale),
          (this._x = (m32 - m23) * scale),
          (this._y = (m13 - m31) * scale),
          (this._z = (m21 - m12) * scale))
        : m22 < m11 && m33 < m11
          ? ((scale = 2 * GameMath.sqrt(1 + m11 - m22 - m33)),
            (this._w = (m32 - m23) / scale),
            (this._x = 0.25 * scale),
            (this._y = (m12 + m21) / scale),
            (this._z = (m13 + m31) / scale))
          : m33 < m22
            ? ((scale = 2 * GameMath.sqrt(1 + m22 - m11 - m33)),
              (this._w = (m13 - m31) / scale),
              (this._x = (m12 + m21) / scale),
              (this._y = 0.25 * scale),
              (this._z = (m23 + m32) / scale))
            : ((scale = 2 * GameMath.sqrt(1 + m33 - m11 - m22)),
              (this._w = (m21 - m12) / scale),
              (this._x = (m13 + m31) / scale),
              (this._y = (m23 + m32) / scale),
              (this._z = 0.25 * scale)),
      this.onChangeCallback(),
      this
    );
  }

  length(): number {
    return GameMath.sqrt(this._x * this._x + this._y * this._y + this._z * this._z + this._w * this._w);
  }

  slerp(quaternion: ThreeQuaternionLike, t: number): this {
    if (0 === t) return this;
    if (1 === t) return this.copy(quaternion) as this;
    const x = this._x;
    const y = this._y;
    const z = this._z;
    const w = this._w;
    let cosine = w * quaternion._w + x * quaternion._x + y * quaternion._y + z * quaternion._z;
    if (
      (cosine < 0
        ? ((this._w = -quaternion._w), (this._x = -quaternion._x), (this._y = -quaternion._y), (this._z = -quaternion._z), (cosine = -cosine))
        : this.copy(quaternion),
      1 <= cosine)
    )
      return ((this._w = w), (this._x = x), (this._y = y), (this._z = z), this);
    let sineSquared = 1 - cosine * cosine;
    if (sineSquared <= Number.EPSILON) {
      const inverseT = 1 - t;
      return (
        (this._w = inverseT * w + t * this._w),
        (this._x = inverseT * x + t * this._x),
        (this._y = inverseT * y + t * this._y),
        (this._z = inverseT * z + t * this._z),
        this.normalize() as this
      );
    }
    const sine = GameMath.sqrt(sineSquared);
    const angle = GameMath.atan2(sine, cosine);
    const firstWeight = GameMath.sin((1 - t) * angle) / sine;
    const secondWeight = GameMath.sin(t * angle) / sine;
    return (
      (this._w = w * firstWeight + this._w * secondWeight),
      (this._x = x * firstWeight + this._x * secondWeight),
      (this._y = y * firstWeight + this._y * secondWeight),
      (this._z = z * firstWeight + this._z * secondWeight),
      this.onChangeCallback(),
      this
    );
  }
}
__export_Quaternion = i;
export { __export_Quaternion as Quaternion };
