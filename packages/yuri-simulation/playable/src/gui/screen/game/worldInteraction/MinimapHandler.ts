import type { MapTilePosition } from '../../../../game/map/TileTypes';
import type { CameraPanValue } from '../../../../engine/renderable/CameraPan';
import type { MapPanningHelperLike } from '../../../../engine/util/MapPanningHelper';

export type MinimapEntity = { isTechno(): boolean };
export type MinimapMap<Tile extends MapTilePosition, Entity extends MinimapEntity> = { getObjectsOnTile(tile: Tile): Entity[] };
export type MinimapShroud<Tile extends MapTilePosition> = { isShrouded(tile: Tile): boolean };
export type MinimapWorldScene = { cameraPan: { setPan(pan: CameraPanValue): void } };
export type MinimapPanningHelper = MapPanningHelperLike;
export type MinimapHover<Tile, Entity> = { entity: undefined; gameObject: Entity | undefined; tile: Tile };

let __export_MinimapHandler: typeof i;
class i<Tile extends MapTilePosition = MapTilePosition, Entity extends MinimapEntity = MinimapEntity> {
  minimap: unknown;
  map: MinimapMap<Tile, Entity>;
  shroud: MinimapShroud<Tile> | undefined;
  worldScene: MinimapWorldScene;
  mapPanningHelper: MinimapPanningHelper;

  constructor(minimap: unknown, map: MinimapMap<Tile, Entity>, shroud: MinimapShroud<Tile> | undefined, worldScene: MinimapWorldScene, mapPanningHelper: MinimapPanningHelper) {
    ((this.minimap = minimap), (this.map = map), (this.shroud = shroud), (this.worldScene = worldScene), (this.mapPanningHelper = mapPanningHelper));
  }
  setShroud(shroud: MinimapShroud<Tile> | undefined): void {
    this.shroud = shroud;
  }
  panToTile(tile: Tile): void {
    this.worldScene.cameraPan.setPan(this.mapPanningHelper.computeCameraPanFromTile(tile.rx, tile.ry));
  }
  getHover(tile: Tile): MinimapHover<Tile, Entity> {
    return {
      entity: void 0,
      gameObject: this.shroud?.isShrouded(tile)
        ? void 0
        : this.map
            .getObjectsOnTile(tile)
            .sort((first, second) => Number(first.isTechno()) - Number(second.isTechno()))
            .shift(),
      tile,
    };
  }
}
__export_MinimapHandler = i;
export { __export_MinimapHandler as MinimapHandler };
