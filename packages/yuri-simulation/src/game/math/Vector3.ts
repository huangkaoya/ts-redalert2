import { clamp } from '../../util/math';
import { GameMath } from './GameMath';
import { Quaternion } from './Quaternion';

class a extends THREE.Vector3 {
  applyEuler(euler: ThreeEulerLike): this {
    return (
      (euler && euler.isEuler) ||
        console.error('THREE.Vector3: .applyEuler() now expects an Euler rotation rather than a Vector3 and order.'),
      this.applyQuaternion(quaternion.setFromEuler(euler)) as this
    );
  }

  applyAxisAngle(axis: ThreeVector3Like, angle: number): this {
    return this.applyQuaternion(quaternion.setFromAxisAngle(axis, angle)) as this;
  }

  length(): number {
    return GameMath.sqrt(this.x * this.x + this.y * this.y + this.z * this.z);
  }

  projectOnPlane(planeNormal: ThreeVector3Like): this {
    return (temporaryVector.copy(this).projectOnVector(planeNormal), this.sub(temporaryVector) as this);
  }

  reflect(normal: ThreeVector3Like): this {
    return this.sub(temporaryVector.copy(normal).multiplyScalar(2 * this.dot(normal))) as this;
  }

  angleTo(vector: ThreeVector3Like): number {
    const theta = this.dot(vector) / GameMath.sqrt(this.lengthSq() * vector.lengthSq());
    return GameMath.acos(clamp(theta, -1, 1));
  }

  distanceTo(vector: ThreeVector3Like): number {
    return GameMath.sqrt(this.distanceToSquared(vector));
  }

  setFromSpherical(spherical: ThreeSphericalLike): this {
    const radius = GameMath.sin(spherical.phi) * spherical.radius;
    return (
      (this.x = radius * GameMath.sin(spherical.theta)),
      (this.y = GameMath.cos(spherical.phi) * spherical.radius),
      (this.z = radius * GameMath.cos(spherical.theta)),
      this
    );
  }

  setFromCylindrical(cylindrical: ThreeCylindricalLike): this {
    return (
      (this.x = cylindrical.radius * GameMath.sin(cylindrical.theta)),
      (this.y = cylindrical.y),
      (this.z = cylindrical.radius * GameMath.cos(cylindrical.theta)),
      this
    );
  }
}

/** Value is the real class; type stays structural for API / duck consumers. */
export const Vector3: typeof a = a;
export type Vector3 = ThreeVector3Like;
export type Vector3Constructor = new (x?: number, y?: number, z?: number) => Vector3;

const quaternion = new Quaternion();
const temporaryVector = new a();
