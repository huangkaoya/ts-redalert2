import { IsoCoords } from '../../../IsoCoords';
import { WithVisibility } from '../../WithVisibility';
import { CompositeDisposable } from '../../../../util/disposable/CompositeDisposable';
import type { MapBoundsModel } from './MinimapTypes';

interface MapBoundsMap { mapBounds: MapBoundsModel; }
interface BoundLineMaterial { dispose(): void; }
interface BoundGeometry { vertices: ThreeVector3Like[]; dispose(): void; }
interface BoundLine extends ThreeObject3DLike { renderOrder: number; }
interface BoundObject extends ThreeObject3DLike { name: string; }
interface MapBoundsThreeRuntime {
  Object3D: new () => BoundObject;
  LineBasicMaterial: new (parameters: { color: number; transparent: boolean; depthTest: boolean; depthWrite: boolean }) => BoundLineMaterial;
  Geometry: new () => BoundGeometry;
  Vector3: new (x: number, y: number, z: number) => ThreeVector3Like;
  Line: new (geometry: BoundGeometry, material: BoundLineMaterial) => BoundLine;
}

const ThreeRuntime = THREE as never as MapBoundsThreeRuntime;

export class MapBounds {
  private readonly withVisibility = new WithVisibility();
  private readonly disposables = new CompositeDisposable();
  private target: BoundObject | undefined;
  private wrapperObj: BoundObject | undefined;

  constructor(private map: MapBoundsMap) {
    const refresh = () => {
      if (this.target && this.wrapperObj) {
        this.target.remove(this.wrapperObj);
        this.wrapperObj = this.build();
        this.target.add(this.wrapperObj);
      }
    };
    map.mapBounds.onLocalResize.subscribe(refresh);
    this.disposables.add(() => map.mapBounds.onLocalResize.unsubscribe(refresh));
  }

  private build(): BoundObject {
    const fullSize = this.map.mapBounds.getClampedFullSize();
    const localSize = this.map.mapBounds.getLocalSize();
    const fullBounds = this.createBoundRect({ x: fullSize.x, y: fullSize.y }, { x: fullSize.x + fullSize.width, y: fullSize.y + fullSize.height }, 16711680);
    fullBounds.matrixAutoUpdate = false;
    const localBounds = this.createBoundRect({ x: localSize.x, y: localSize.y }, { x: localSize.x + localSize.width, y: localSize.y + localSize.height - 1 }, 255);
    localBounds.matrixAutoUpdate = false;
    const wrapper = new ThreeRuntime.Object3D();
    wrapper.matrixAutoUpdate = false;
    wrapper.add(fullBounds);
    wrapper.add(localBounds);
    return wrapper;
  }

  private createBoundRect(start: Point2, end: Point2, color: number): BoundLine {
    const topLeft = IsoCoords.screenTileToWorld(start.x, start.y);
    const bottomRight = IsoCoords.screenTileToWorld(end.x, end.y);
    const topRight = IsoCoords.screenTileToWorld(end.x, start.y);
    const bottomLeft = IsoCoords.screenTileToWorld(start.x, end.y);
    const material = new ThreeRuntime.LineBasicMaterial({ color, transparent: true, depthTest: false, depthWrite: false });
    const geometry = new ThreeRuntime.Geometry();
    geometry.vertices.push(
      new ThreeRuntime.Vector3(topLeft.x, 0, topLeft.y), new ThreeRuntime.Vector3(bottomLeft.x, 0, bottomLeft.y),
      new ThreeRuntime.Vector3(bottomRight.x, 0, bottomRight.y), new ThreeRuntime.Vector3(topRight.x, 0, topRight.y),
      new ThreeRuntime.Vector3(topLeft.x, 0, topLeft.y),
    );
    this.disposables.add(geometry, material);
    const line = new ThreeRuntime.Line(geometry, material);
    line.renderOrder = 1e6;
    return line;
  }

  get3DObject(): BoundObject | undefined { return this.target; }

  create3DObject(): void {
    if (!this.target) {
      const target = new ThreeRuntime.Object3D();
      target.matrixAutoUpdate = false;
      target.name = 'map_bounds';
      target.visible = this.withVisibility.isVisible();
      this.target = target;
      if (!this.wrapperObj && target.visible) { this.wrapperObj = this.build(); target.add(this.wrapperObj); }
    }
  }

  update(): void {}

  setVisible(visible: boolean): void {
    if (visible !== this.withVisibility.isVisible()) {
      this.withVisibility.setVisible(visible);
      if (this.target) {
        if (this.target.visible = visible) { if (!this.wrapperObj) this.wrapperObj = this.build(); this.target.add(this.wrapperObj); }
        else if (this.wrapperObj) this.target.remove(this.wrapperObj);
      }
    }
  }

  dispose(): void { this.disposables.dispose(); }
}
