import { ZoneType } from '../../../../game/gameobject/unit/ZoneType';
import { clamp } from '../../../../util/math';

type ThreeMath = { Math: { degToRad(degrees: number): number } };
const Three = THREE as never as ThreeMath;

export type RotorObject = { zone?: ZoneType; rules: { idleRate?: number } };
export type RotorAnimation = { idleSpeed?: number; speed?: number };

let __export_RotorHelper: typeof i;
class i {
  static computeRotationStep(object: RotorObject, currentRotationStep: number, animation: RotorAnimation): number {
    var isAirborne = object.zone === ZoneType.Air,
      idleRate = object.rules.idleRate,
      hasIdleRotation = isAirborne || !!animation.idleSpeed || !!idleRate;
    let speed = animation.speed ?? 67;
    isAirborne || (animation.idleSpeed ? (speed = animation.idleSpeed) : idleRate && (speed /= idleRate));
    var direction = Math.sign(speed),
      maxRotationStep = Math.abs(Three.Math.degToRad(speed)),
      rotationMagnitude = Math.abs(currentRotationStep);
    return direction * clamp(rotationMagnitude + 0.1 * (hasIdleRotation ? 1 : (rotationMagnitude / maxRotationStep) * -0.5), 0, maxRotationStep);
  }
}
__export_RotorHelper = i;
export { __export_RotorHelper as RotorHelper };
