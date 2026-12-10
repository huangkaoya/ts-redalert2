import { rectContainsPoint } from '../../util/geometry';
import type { IntersectMapTile } from './MapTileIntersectHelper';

interface IntersectObject {
  visible: boolean;
  userData: { id?: string | number };
  children: IntersectObject[];
  parent?: IntersectObject;
}
interface IntersectGameObject {
  isDestroyed: boolean;
  isCrashing: boolean;
  isUnit(): boolean;
  isBuilding(): boolean;
  position: { worldPosition: import('./MapPanningHelper').MapPanningWorldPosition };
}
interface IntersectRenderable {
  gameObject: IntersectGameObject;
  getIntersectTarget?(): IntersectObject | IntersectObject[] | undefined;
}
interface IntersectRenderableManager {
  getRenderableContainer(): { get3DObject(): IntersectObject } | undefined;
  getRenderableById(id: string | number): IntersectRenderable;
  getRenderableByGameObject(object: IntersectGameObject): IntersectRenderable | undefined;
}
interface IntersectMap { getObjectsOnTile(tile: IntersectMapTile): IntersectGameObject[]; }
interface IntersectMapTileHelper { getTileAtScreenPoint(point: { x: number; y: number }): IntersectMapTile | undefined; }
interface IntersectRaycastHelper { intersect(point: { x: number; y: number }, objects: IntersectObject[], recursive: boolean): { object: IntersectObject; point: ThreeVector3Like }[]; }
interface IntersectScene { viewport: ScreenRect; }
interface IntersectWorldViewportHelper { intersectsScreenBox(position: import('./MapPanningHelper').MapPanningWorldPosition, box: unknown): boolean; }
export interface EntityIntersectResult { renderable: IntersectRenderable; point: ThreeVector3Like; }

let __export_EntityIntersectHelper: typeof EntityIntersectHelper;
class EntityIntersectHelper {
  constructor(
    readonly map: IntersectMap,
    readonly renderableManager: IntersectRenderableManager,
    readonly mapTileIntersectHelper: IntersectMapTileHelper,
    readonly raycastHelper: IntersectRaycastHelper,
    readonly scene: IntersectScene,
    readonly worldViewportHelper: IntersectWorldViewportHelper,
  ) {}
  getEntitiesAtScreenBox(box: unknown): IntersectRenderable[] {
    const container = this.renderableManager.getRenderableContainer();
    if (!container) return [];
    const targets = this.collectIntersectTargets(container.get3DObject());
    const renderables = new Set<IntersectRenderable>();
    return (targets.forEach((target) => renderables.add(this.renderableManager.getRenderableById(this.findRenderableId(target)))), [...renderables].filter((renderable) => this.worldViewportHelper.intersectsScreenBox(renderable.gameObject.position.worldPosition, box)));
  }
  getEntityAtScreenPoint(point: { x: number; y: number }): EntityIntersectResult | undefined {
    if (!rectContainsPoint(this.scene.viewport, point)) return;
    const container = this.renderableManager.getRenderableContainer();
    if (!container) return;
    const hits = this.raycastHelper.intersect(point, this.collectIntersectTargets(container.get3DObject()), false);
    if (!hits.length) return;
    const results = hits.map((hit) => ({ renderable: this.renderableManager.getRenderableById(this.findRenderableId(hit.object)), point: hit.point }));
    const unit = results.find((result) => result.renderable.gameObject.isUnit());
    if (unit) return unit;
    const building = results.find((result) => result.renderable.gameObject.isBuilding() && result.renderable.getIntersectTarget?.());
    if (!building) return results[0];
    const tile = this.mapTileIntersectHelper.getTileAtScreenPoint(point);
    if (tile) {
      // A simulation object may still be waiting for its viewport resource lease.
      for (const object of this.map.getObjectsOnTile(tile)) {
        if (!object.isBuilding()) continue;
        const renderable = this.renderableManager.getRenderableByGameObject(object);
        if (renderable?.getIntersectTarget?.() !== undefined) return { renderable, point: building.point };
      }
    }
  }
  collectIntersectTargets(object: IntersectObject, targets: IntersectObject[] = []): IntersectObject[] {
    if (!object.visible) return targets;
    if (object.userData.id !== undefined) {
      const renderable = this.renderableManager.getRenderableById(object.userData.id);
      if (!renderable) throw new Error(`Entity not found (id = "${object.userData.id}")`);
      if (!renderable.gameObject.isDestroyed && !renderable.gameObject.isCrashing) {
        const target = renderable.getIntersectTarget?.();
        Array.isArray(target) ? targets.push(...target) : target && targets.push(target);
      }
    }
    for (const child of object.children) child.visible && this.collectIntersectTargets(child, targets);
    return targets;
  }
  findRenderableId(object: IntersectObject): string | number {
    let id: string | number | undefined;
    for (; (id = object.userData.id), (object = object.parent!), id === undefined && object.parent; );
    if (id === undefined) throw new Error('No attached renderable ID found for Object3D.');
    return id;
  }
}
__export_EntityIntersectHelper = EntityIntersectHelper;
export { __export_EntityIntersectHelper as EntityIntersectHelper };
