import { EventType } from '../../../../game/event/EventType';
import { CompositeDisposable } from '../../../../util/disposable/CompositeDisposable';
import type { MapLayerCamera } from '../../../../engine/renderable/entity/map/MapLayerTypes';
import type { MapTilePosition } from '../../../../game/map/TileTypes';
import * as PlacementGridModule from './placementMode/PlacementGrid';
import type { PlacementGridModel } from './placementMode/PlacementGridModel';

/** Placement tile identity — unique MapTilePosition, not bare object. */
export type PendingPlacementTile = MapTilePosition;

export interface PendingPlacement {
  rules: { name: string };
  tile: PendingPlacementTile;
}

export interface PendingPlacementConstructionWorker {
  getPlacementPreview(
    name: string,
    tile: PendingPlacementTile,
    options: { normalizedTile: true; useCommandShroud: true },
  ): PlacementGridModel['tiles'];
}

export interface PendingPlacementGrid {
  dispose(): void;
}

export interface PendingPlacementWorldScene {
  camera: MapLayerCamera;
  add(grid: PendingPlacementGrid): void;
  remove(grid: PendingPlacementGrid): void;
}

export interface PendingPlacementRenderer {
  onFrame: {
    subscribe(listener: () => void): void;
    unsubscribe(listener: () => void): void;
  };
}

export interface PendingPlacementGame<Placement extends PendingPlacement = PendingPlacement> {
  map: { tiles: unknown };
  events: {
    subscribe(
      type: EventType,
      listener: (event: { target: Placement } | { tile: PendingPlacementTile }) => void,
    ): () => void;
  };
  getConstructionWorker(player: unknown): PendingPlacementConstructionWorker;
}

type PlacementGridConstructor = new (
  viewModel: PlacementGridModel,
  camera: MapLayerCamera,
  mapTiles: unknown,
) => PendingPlacementGrid;

let __export_PendingPlacementHandler: typeof a;
class a<Placement extends PendingPlacement = PendingPlacement> {
  game: PendingPlacementGame<Placement>;
  constructionWorker: PendingPlacementConstructionWorker;
  renderer: PendingPlacementRenderer;
  worldScene: PendingPlacementWorldScene;
  placements: Placement[];
  gridModels: Map<Placement, PlacementGridModel>;
  grids: Map<Placement, PendingPlacementGrid>;
  disposables: CompositeDisposable;
  onFrame: () => void;

  static factory<Placement extends PendingPlacement>(
    e: PendingPlacementGame<Placement>,
    t: unknown,
    i: PendingPlacementRenderer,
    r: PendingPlacementWorldScene,
  ): a<Placement> {
    const s = e.getConstructionWorker(t);
    return new this(e, s, i, r);
  }
  constructor(
    e: PendingPlacementGame<Placement>,
    t: PendingPlacementConstructionWorker,
    i: PendingPlacementRenderer,
    r: PendingPlacementWorldScene,
  ) {
    ((this.game = e),
      (this.constructionWorker = t),
      (this.renderer = i),
      (this.worldScene = r),
      (this.placements = []),
      (this.gridModels = new Map()),
      (this.grids = new Map()),
      (this.disposables = new CompositeDisposable()),
      (this.onFrame = () => {
        for (const t of this.placements) {
          const e = this.gridModels.get(t);
          e &&
            ((e.tiles = this.constructionWorker.getPlacementPreview(t.rules.name, t.tile, {
              normalizedTile: true,
              useCommandShroud: true,
            })));
        }
      }));
  }
  pushPlacementInfo(e: Placement): void {
    (this.placements.push(e), this.addGrid(e));
  }
  init(): void {
    (this.renderer.onFrame.subscribe(this.onFrame),
      this.disposables.add(() => this.renderer.onFrame.unsubscribe(this.onFrame)),
      this.disposables.add(
        this.game.events.subscribe(EventType.BuildingPlace, (e) => {
          this.removePendingPlacement((e as { target: Placement }).target.tile);
        }),
        this.game.events.subscribe(EventType.BuildingFailedPlace, (e) => {
          this.removePendingPlacement((e as { tile: PendingPlacementTile }).tile);
        }),
      ));
  }
  removePendingPlacement(t: PendingPlacementTile): void {
    const e = this.placements.findIndex((e) => e.tile === t);
    const i = this.placements[e];
    -1 !== e && (this.placements.splice(e, 1), this.removeGrid(i));
  }
  addGrid(e: Placement): void {
    const t: PlacementGridModel = {
      tiles: this.constructionWorker.getPlacementPreview(e.rules.name, e.tile, {
        normalizedTile: true,
        useCommandShroud: true,
      }),
      visible: !0,
      rangeIndicator: void 0,
      rangeIndicatorColor: void 0,
      showBusy: !0,
    };
    const PlacementGrid = PlacementGridModule.PlacementGrid as PlacementGridConstructor;
    const i = new PlacementGrid(t, this.worldScene.camera, this.game.map.tiles);
    (this.worldScene.add(i), this.gridModels.set(e, t), this.grids.set(e, i));
  }
  removeGrid(e: Placement): void {
    const t = this.grids.get(e);
    t && (this.worldScene.remove(t), t.dispose(), this.gridModels.delete(e));
  }
  dispose(): void {
    for (const e of this.placements) this.removeGrid(e);
    this.disposables.dispose();
  }
}
__export_PendingPlacementHandler = a;
export { __export_PendingPlacementHandler as PendingPlacementHandler };
