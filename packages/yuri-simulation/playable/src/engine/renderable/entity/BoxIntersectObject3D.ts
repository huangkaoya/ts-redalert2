let __export_BoxIntersectObject3D: typeof i;
const s = new THREE.Ray(),
  a = new THREE.Matrix4(),
  n = new THREE.Box3(),
  o = new THREE.Vector3();
class i extends THREE.Object3D {
  boxSize: ThreeVector3Like;

  constructor(e: ThreeVector3Like) {
    (super(), (this.boxSize = e));
  }
  raycast(t: ThreeRaycastParams, i: ThreeRaycastIntersection[]): void {
    if (this.parent) {
      (a.getInverse(this.parent.matrixWorld), s.copy(t.ray).applyMatrix4(a), o.copy(this.position));
      let e = n.setFromCenterAndSize(o, this.boxSize);
      if (s.intersectsBox(e)) {
        const r = new THREE.Vector3();
        (e.getCenter(r),
          r.applyMatrix4(this.parent.matrixWorld),
          i.push({
            distance: t.ray.origin.distanceTo(r),
            point: r,
            object: this,
          }));
      }
    }
  }
}
__export_BoxIntersectObject3D = i;
export { __export_BoxIntersectObject3D as BoxIntersectObject3D };
