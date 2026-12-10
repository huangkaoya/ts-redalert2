import { clamp } from '../../util/math';
import { GameMath } from './GameMath';
import { Matrix4 } from './Matrix4';
import { Quaternion } from './Quaternion';
import { Vector2 } from './Vector2';
import { Vector3 } from './Vector3';

function radToDeg(e: number): number {
  return e * THREE.Math.RAD2DEG;
}

function degToRad(e: number): number {
  return e * THREE.Math.DEG2RAD;
}

function angleDegFromVec2(e: Pick<ThreeVector2Like, 'angle'>): number {
  return Math.round(radToDeg(e.angle()));
}

function quaternionAngleDeg(e: ThreeQuaternionLike, t: ThreeQuaternionLike): number {
  const i = radToDeg(2 * GameMath.acos(Math.abs(clamp(e.dot(t), -1, 1))));
  return Math.round(i);
}

function quaternionFromVec3(e: ThreeVector3Like, t: ThreeQuaternionLike = new Quaternion()): ThreeQuaternionLike {
  return t.setFromRotationMatrix(matrix.lookAt(e, origin, up));
}

function rotateVec2(e: ThreeVector2Like, t: number): ThreeVector2Like {
  const i = degToRad(Math.floor(t));
  return e.rotateAround(vector2Origin, i);
}

function angleDegBetweenVec2(e: Pick<ThreeVector2Like, 'angle'>, t: Pick<ThreeVector2Like, 'angle'>): number {
  const i = angleDegFromVec2(e);
  const r = angleDegFromVec2(t);
  return Math.min((i - r + 360) % 360, (r - i + 360) % 360);
}

function angleDegBetweenVec3(e: ThreeVector3Like, t: ThreeVector3Like): number {
  return quaternionAngleDeg(quaternionFromVec3(e, firstQuaternion), quaternionFromVec3(t, secondQuaternion));
}

function rotateVec3Towards(e: ThreeVector3Like, t: ThreeVector3Like, i: number): void {
  const r = e.length();
  const s = quaternionFromVec3(t, firstQuaternion);
  const a = quaternionFromVec3(e, secondQuaternion);
  (function (e: ThreeQuaternionLike, t: ThreeQuaternionLike, i: number): void {
    let r = quaternionAngleDeg(e, t);
    if (0 !== r) {
      r = Math.min(1, i / r);
      e.slerp(t, r);
    }
  })(a, s, i);
  e.set(0, 0, 1).applyQuaternion(a).setLength(r);
}

const vector2Origin = new Vector2();
const matrix = new Matrix4();
const origin = new Vector3(0, 0, 0);
const up = new Vector3(0, 1, 0);
const firstQuaternion = new Quaternion();
const secondQuaternion = new Quaternion();

export {
  radToDeg,
  degToRad,
  rotateVec2,
  angleDegFromVec2,
  angleDegBetweenVec2,
  angleDegBetweenVec3,
  quaternionFromVec3,
  rotateVec3Towards,
};
