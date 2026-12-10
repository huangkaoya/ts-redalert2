import { PointerType } from '../../../../engine/type/PointerType';
import type { MapTilePosition } from '../../../../game/map/TileTypes';
import { EventDispatcher, type EventLike } from '../../../../util/event';
import {
  type InteractionModeHover,
  type InteractionModePlayer,
  type InteractionModePointer,
  type InteractionModeRenderer,
} from './InteractionModeTypes';

interface RepairableBuilding {
  id: number;
  isBuilding(): boolean;
  owner: InteractionModePlayer;
  healthTrait: { health: number };
  rules: {
    repairable: boolean;
    clickRepairable: boolean;
  };
}

interface RepairModeGame {
  map: {
    getObjectsOnTile(tile: MapTilePosition): RepairableBuilding[];
  };
}

interface RepairModeSidebarModel {
  repairMode: boolean;
}

let __export_RepairMode: typeof RepairMode;
class RepairMode {
  game: RepairModeGame;
  player: InteractionModePlayer;
  sidebarModel: RepairModeSidebarModel;
  pointer: InteractionModePointer;
  renderer: InteractionModeRenderer;
  private readonly _onExecute: EventDispatcher<RepairableBuilding, RepairMode>;
  currentTile: MapTilePosition | undefined;
  lastTile: MapTilePosition | undefined;
  lastUpdate: number | undefined;
  onFrame: (time: number) => void;

  get onExecute(): EventLike<RepairableBuilding, RepairMode> {
    return this._onExecute.asEvent();
  }

  static factory(
    this: new (
      game: RepairModeGame,
      player: InteractionModePlayer,
      sidebarModel: RepairModeSidebarModel,
      pointer: InteractionModePointer,
      renderer: InteractionModeRenderer,
    ) => RepairMode,
    game: RepairModeGame,
    player: InteractionModePlayer,
    sidebarModel: RepairModeSidebarModel,
    pointer: InteractionModePointer,
    renderer: InteractionModeRenderer,
  ): RepairMode {
    return new this(game, player, sidebarModel, pointer, renderer);
  }

  constructor(
    game: RepairModeGame,
    player: InteractionModePlayer,
    sidebarModel: RepairModeSidebarModel,
    pointer: InteractionModePointer,
    renderer: InteractionModeRenderer,
  ) {
    ((this.game = game),
      (this.player = player),
      (this.sidebarModel = sidebarModel),
      (this.pointer = pointer),
      (this.renderer = renderer),
      (this._onExecute = new EventDispatcher()),
      (this.onFrame = (time) => {
        let currentTile: MapTilePosition | undefined;
        let canRepair: boolean;
        (this.lastTile !== this.currentTile || !this.lastUpdate || time - this.lastUpdate >= 1e3 / 15) &&
          ((this.lastTile = this.currentTile),
          (this.lastUpdate = time),
          (canRepair = !(!(currentTile = this.currentTile) || !this.findRepairableBuilding(currentTile))),
          this.pointer.setPointerType(
            currentTile
              ? canRepair
                ? PointerType.SideRepair
                : PointerType.NoRepair
              : PointerType.Default,
          ));
      }));
  }

  enter(): void {
    ((this.sidebarModel.repairMode = !0),
      (this.currentTile = void 0),
      (this.lastTile = void 0),
      (this.lastUpdate = void 0),
      this.renderer.onFrame.subscribe(this.onFrame));
  }

  hover(hover: InteractionModeHover | undefined, isAlternate: boolean): void {
    isAlternate || (this.currentTile = hover?.tile);
  }

  findRepairableBuilding(tile: MapTilePosition): RepairableBuilding | undefined {
    return this.game.map
      .getObjectsOnTile(tile)
      .find(
        (gameObject) =>
          gameObject.isBuilding() &&
          gameObject.owner === this.player &&
          gameObject.healthTrait.health < 100 &&
          gameObject.rules.repairable &&
          gameObject.rules.clickRepairable,
      );
  }

  execute(hover: InteractionModeHover | undefined, isAlternate: boolean): boolean {
    if (isAlternate) return !1;
    const tile = hover?.tile;
    if (!tile) return !1;
    const building = this.findRepairableBuilding(tile);
    return (building && this._onExecute.dispatch(this, building), !1);
  }

  cancel(): void {
    this.end();
  }

  end(): void {
    ((this.sidebarModel.repairMode = !1), this.renderer.onFrame.unsubscribe(this.onFrame));
  }

  dispose(): void {
    this.end();
  }
}
__export_RepairMode = RepairMode;
export { __export_RepairMode as RepairMode };
