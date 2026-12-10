import { EventDispatcher, type EventLike } from '../../util/event';

export interface RenderablePositionTarget {
  get3DObject(): ThreeObject3DLike | undefined;
}

/** Unique position trait shared by entity renderables; do not redeclare per-entity ducks. */
export interface RenderablePositionTrait {
  applyTo(target: RenderablePositionTarget): void;
  getPosition(): ThreeVector3Like;
  matrixUpdate: boolean;
  readonly onPositionUpdate: EventLike<ThreeVector3Like, RenderablePositionTarget>;
  setPosition(x: number, y: number, z: number): void;
}

let __export_WithPosition: typeof i;
class i implements RenderablePositionTrait {
  matrixUpdate: boolean;
  position: ThreeVector3Like;
  target: RenderablePositionTarget | undefined;
  private readonly _onPositionUpdate: EventDispatcher<ThreeVector3Like, RenderablePositionTarget>;

  constructor() {
    ((this.matrixUpdate = !1), (this.position = new THREE.Vector3()), (this._onPositionUpdate = new EventDispatcher()));
  }
  get onPositionUpdate(): EventLike<ThreeVector3Like, RenderablePositionTarget> {
    return this._onPositionUpdate.asEvent();
  }
  setPosition(x: number, y: number, z: number): void {
    ((this.position.x = x), (this.position.y = y), (this.position.z = z), this.updatePosition());
  }
  getPosition(): ThreeVector3Like {
    return this.position;
  }
  updatePosition(): void {
    if (this.target) {
      let object3D = this.target.get3DObject();
      (object3D &&
        (object3D.position.set(this.position.x, this.position.y, this.position.z),
        this.matrixUpdate && (object3D.matrix.setPosition(object3D.position), (object3D.matrixWorldNeedsUpdate = !0))),
        this._onPositionUpdate.dispatch(this.target, this.position));
    }
  }
  applyTo(target: RenderablePositionTarget): void {
    ((this.target = target), this.updatePosition());
  }
}
__export_WithPosition = i;
export { __export_WithPosition as WithPosition };
