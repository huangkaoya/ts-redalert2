import { EventDispatcher } from '../../../../util/event';
import type { EventLike } from '../../../../util/event';
import { Coords } from '../../../../game/Coords';
import type { IntersectMapTile } from '../../../../engine/util/MapTileIntersectHelper';

/** Unique tile face from MapTileIntersectHelper — not bare object. */
type HoverTile = IntersectMapTile;

interface HoverPoint extends Point2 { z: number; }
export interface MapHoverGameObject {
  id: number;
  isDestroyed: boolean;
  isCrashing: boolean;
  art: { isVoxel: boolean };
  tile: HoverTile;
  tileElevation: number | undefined;
  getFoundation(): { width: number; height: number };
  isBuilding(): boolean;
  isTechno(): boolean;
  isOverlay(): boolean;
  isBridge(): boolean;
}
export interface MapHoverRenderable {
  gameObject: MapHoverGameObject;
  selectionModel?: { setHover(hovered: boolean): void };
  getUiName?(): string | undefined;
}
interface HoverIntersection { renderable: MapHoverRenderable; point: HoverPoint; }
interface EntityIntersectHelper { getEntityAtScreenPoint(point: Point2): HoverIntersection | undefined; }
interface MapTileIntersectHelper { getTileAtScreenPoint(point: Point2): HoverTile | undefined; }
interface HoverMap {
  tiles: { getByMapCoords(x: number, y: number): HoverTile | undefined };
  tileOccupation: { getBridgeOnTile(tile: HoverTile): unknown };
}
interface HoverShroud { isShrouded(tile: HoverTile, elevation: number | undefined): boolean; }
interface HoverRenderer { onFrame: EventLike<number>; }
interface HoverVector2 { x: number; y: number; multiplyScalar(value: number): HoverVector2; floor(): HoverVector2; }
interface HoverThreeRuntime { Vector2: new (x: number, y: number) => HoverVector2; }

export interface MapHoverValue {
  entity: MapHoverRenderable | undefined;
  gameObject: MapHoverGameObject | undefined;
  tile: HoverTile;
}

const ThreeRuntime = THREE as never as HoverThreeRuntime;

export class MapHoverHandler {
  private currentHoverEntity: MapHoverRenderable | undefined;
  private currentHoverTile: HoverTile | undefined;
  private lastPointerPos: Point2 | undefined;
  private lastUpdate: number | undefined;
  private isActive = false;
  private needsUpdate = false;
  private _onHoverChange = new EventDispatcher<MapHoverValue | undefined, MapHoverHandler>();
  private onFrame: (time: number) => void;

  get onHoverChange(): EventLike<MapHoverValue | undefined, MapHoverHandler> {
    return this._onHoverChange.asEvent();
  }

  constructor(
    private entityIntersectHelper: EntityIntersectHelper,
    private mapTileIntersectHelper: MapTileIntersectHelper,
    private map: HoverMap,
    private shroud: HoverShroud | undefined,
    private renderer: HoverRenderer,
  ) {
    this.onFrame = (time) => {
      if (this.isActive && (this.needsUpdate || !this.lastUpdate || time - this.lastUpdate >= 1000 / 15)) {
        this.needsUpdate = false;
        this.lastUpdate = time;
        this.doUpdate();
      }
    };
  }

  getCurrentHover(): MapHoverValue | undefined {
    if (!this.currentHoverTile) return undefined;
    if (this.currentHoverEntity?.gameObject.isDestroyed || this.currentHoverEntity?.gameObject.isCrashing) {
      return { entity: undefined, gameObject: undefined, tile: this.currentHoverTile };
    }
    return { entity: this.currentHoverEntity, gameObject: this.currentHoverEntity?.gameObject, tile: this.currentHoverTile };
  }

  setShroud(shroud: HoverShroud | undefined): void {
    this.shroud = shroud;
  }

  update(pointerPosition: Point2, immediate = false): void {
    this.lastPointerPos = pointerPosition;
    if (immediate) this.doUpdate();
    else if (!this.isActive) {
      this.isActive = true;
      this.needsUpdate = true;
      this.renderer.onFrame.subscribe(this.onFrame);
    }
  }

  private doUpdate(): void {
    const previousEntity = this.currentHoverEntity;
    const previousTile = this.currentHoverTile;
    const intersection = this.entityIntersectHelper.getEntityAtScreenPoint(this.lastPointerPos!);
    if (intersection) {
      this.currentHoverEntity = intersection.renderable;
      const gameObject = intersection.renderable.gameObject;
      const foundation = gameObject.getFoundation();
      let tile: HoverTile | undefined;
      if (gameObject.isBuilding() && (foundation.width > 1 || foundation.height > 1)) {
        tile = this.mapTileIntersectHelper.getTileAtScreenPoint(this.lastPointerPos!);
      } else if (gameObject.isTechno() && !gameObject.art.isVoxel) {
        tile = gameObject.tile;
      } else {
        const mapPosition = new ThreeRuntime.Vector2(intersection.point.x, intersection.point.z)
          .multiplyScalar(1 / Coords.LEPTONS_PER_TILE)
          .floor();
        tile = this.map.tiles.getByMapCoords(mapPosition.x, mapPosition.y);
        if (!tile) console.warn(`No tile exists at rx,ry="${JSON.stringify(mapPosition)}". Falling back to obj location.`);
      }
      tile = tile || gameObject.tile;
      const bridge = this.map.tileOccupation.getBridgeOnTile(tile);
      if (this.currentHoverEntity.gameObject.isOverlay() && this.currentHoverEntity.gameObject.isBridge() && !bridge) {
        this.currentHoverEntity = undefined;
      }
      this.currentHoverTile = tile;
    } else {
      this.currentHoverEntity = undefined;
      this.currentHoverTile = this.mapTileIntersectHelper.getTileAtScreenPoint(this.lastPointerPos!);
    }

    if (
      this.shroud &&
      this.currentHoverTile &&
      this.shroud.isShrouded(this.currentHoverTile, this.currentHoverEntity?.gameObject.tileElevation) &&
      !(this.currentHoverEntity?.gameObject.isOverlay() && this.currentHoverEntity.gameObject.isBridge())
    ) {
      this.currentHoverEntity = undefined;
    }
    if (this.currentHoverEntity !== previousEntity || this.currentHoverTile !== previousTile) {
      previousEntity?.selectionModel?.setHover(false);
      this.currentHoverEntity?.selectionModel?.setHover(true);
      this._onHoverChange.dispatch(this, this.getCurrentHover());
    }
  }

  finish(): void {
    this.currentHoverEntity?.selectionModel?.setHover(false);
    this.currentHoverEntity = undefined;
    this.currentHoverTile = undefined;
    if (this.isActive) {
      this.renderer.onFrame.unsubscribe(this.onFrame);
      this.isActive = false;
      this.needsUpdate = false;
    }
  }

  dispose(): void {
    this.finish();
  }
}
