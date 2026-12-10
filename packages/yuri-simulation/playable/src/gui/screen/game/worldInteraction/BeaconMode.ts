import { PointerType } from '../../../../engine/type/PointerType';
import type { MapTilePosition } from '../../../../game/map/TileTypes';
import { EventDispatcher, type EventLike } from '../../../../util/event';

interface BeaconPointer {
  setPointerType(pointerType: PointerType): void;
}

interface BeaconRenderer {
  onFrame: EventLike<number>;
}

interface BeaconHover {
  tile: MapTilePosition;
}

let __export_BeaconMode: typeof i;
class i {
  pointer: BeaconPointer;
  renderer: BeaconRenderer;
  _onExecute: EventDispatcher<MapTilePosition, i>;
  currentTile: MapTilePosition | undefined;
  lastTile: MapTilePosition | undefined;
  lastUpdate: number | undefined;
  onFrame: (time: number) => void;

  get onExecute(): EventLike<MapTilePosition, i> {
    return this._onExecute.asEvent();
  }

  static factory(pointer: BeaconPointer, renderer: BeaconRenderer): i {
    return new this(pointer, renderer);
  }

  constructor(pointer: BeaconPointer, renderer: BeaconRenderer) {
    ((this.pointer = pointer),
      (this.renderer = renderer),
      (this._onExecute = new EventDispatcher()),
      (this.onFrame = (time) => {
        const currentTile = this.currentTile;
        (this.lastTile !== currentTile || !this.lastUpdate || time - this.lastUpdate >= 1e3 / 15) &&
          ((this.lastTile = currentTile),
          (this.lastUpdate = time),
          this.pointer.setPointerType(currentTile ? PointerType.Beacon : PointerType.Default));
      }));
  }

  enter(): void {
    ((this.currentTile = void 0),
      (this.lastTile = void 0),
      (this.lastUpdate = void 0),
      this.renderer.onFrame.subscribe(this.onFrame));
  }

  hover(hover: BeaconHover | undefined, isMinimapHover: boolean): void {
    isMinimapHover || (this.currentTile = hover?.tile);
  }

  execute(hover: BeaconHover | undefined, isMinimapHover: boolean): false | undefined {
    if (isMinimapHover) return false;
    const tile = hover?.tile;
    if (!tile) return false;
    (this._onExecute.dispatch(this, tile), this.end());
  }

  cancel(): void {
    this.end();
  }

  end(): void {
    this.renderer.onFrame.unsubscribe(this.onFrame);
  }

  dispose(): void {
    this.end();
  }
}
__export_BeaconMode = i;
export { __export_BeaconMode as BeaconMode };
