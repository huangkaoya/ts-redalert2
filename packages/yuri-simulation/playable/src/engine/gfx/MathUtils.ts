type VectorLike = { sub(value: VectorLike): VectorLike; add(value: VectorLike): VectorLike; applyAxisAngle(axis: VectorLike, angle: number): VectorLike };
type RotationLike = { y: number };
type TransformParent = { localToWorld(value: VectorLike): void; worldToLocal(value: VectorLike): void };
type RotatableObject = { parent?: TransformParent; position: VectorLike; rotateOnAxis(axis: VectorLike, angle: number): void };
type CameraLike = { rotation: RotationLike };
type CameraRelativeObject = { setRotationFromQuaternion(quaternion: unknown): void; translateZ(distance: number): void; setRotationFromEuler(euler: unknown): void };
type LegacyThreeMath = { Quaternion: new () => { setFromEuler(rotation: RotationLike): unknown }; Euler: new (x: number, y: number, z: number) => unknown };
const Three = THREE as never as LegacyThreeMath;

let __export_MathUtils: typeof i;
class i {
  static rotateObjectAboutPoint(object: RotatableObject, point: VectorLike, axis: VectorLike, angle: number, world = !1): void {
    ((world = void 0 !== world && world) && object.parent!.localToWorld(object.position), object.position.sub(point), object.position.applyAxisAngle(axis, angle), object.position.add(point), world && object.parent!.worldToLocal(object.position), object.rotateOnAxis(axis, angle));
  }
  static translateTowardsCamera(object: CameraRelativeObject, camera: CameraLike, distance: number): void {
    const quaternion = new Three.Quaternion().setFromEuler(camera.rotation);
    (object.setRotationFromQuaternion(quaternion), object.translateZ(distance * Math.cos(camera.rotation.y)), object.setRotationFromEuler(new Three.Euler(0, 0, 0)));
  }
}
__export_MathUtils = i;
export { __export_MathUtils as MathUtils };
