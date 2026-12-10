import { TerrainType } from '../../engine/type/TerrainType';
import { EventDispatcher, type EventLike } from '../../util/event';
import { getLandType, LandType } from '../type/LandType';
import { getZoneType, ZoneType } from '../gameobject/unit/ZoneType';
import type { MapTilePosition } from './TileTypes';
import type { TileFoundation } from './tileFinder/TileFinderTypes';
import type { IniValueReader } from '../rules/IniValueReader';

export enum LayerType {
  All,
  Ground,
  Air,
}

export interface TileOccupationTile extends MapTilePosition {
  landType: LandType;
  onBridgeLandType: LandType | undefined;
  terrainType: TerrainType;
}

export interface TileOccupationObject<Tile extends TileOccupationTile = TileOccupationTile> {
  rules: {
    wall: boolean;
    crushable?: boolean;
    isARock?: boolean;
    isRubble?: boolean;
    land?: LandType;
    ini?: Pick<IniValueReader, 'getNumber'>;
  };
  zone: ZoneType;
  getFoundation(): TileFoundation;
  getLandType(): LandType;
  isBridge(): boolean;
  isHighBridge?(): boolean;
  isXBridge?(): boolean;
  isBridgePlaceholder(): boolean;
  isBuilding(): boolean;
  isOverlay(): boolean;
  isTerrain?(): boolean;
  isTechno(): boolean;
  isUnit(): boolean;
}

export interface TileOccupationTiles<Tile extends TileOccupationTile> {
  getAll(): Iterable<Tile>;
  getInRectangle(tile: Tile, foundation: TileFoundation): Tile[];
}

export interface TileOccupationChange<Tile extends TileOccupationTile, Object extends TileOccupationObject<Tile>> {
  object: Object;
  tiles: Tile[];
  type: 'added' | 'removed';
}

export class TileOccupation<
  Tile extends TileOccupationTile = TileOccupationTile,
  Object extends TileOccupationObject<Tile> = TileOccupationObject<Tile>,
> {
  private readonly _onChange = new EventDispatcher<TileOccupationChange<Tile, Object>, TileOccupation<Tile, Object>>();
  private readonly emptyTiles = new Set<Tile>();
  private readonly tileOccupation: Array<Array<Set<Object> | undefined> | undefined> = [];

  get onChange(): EventLike<TileOccupationChange<Tile, Object>, TileOccupation<Tile, Object>> {
    return this._onChange.asEvent();
  }

  constructor(private readonly tiles: TileOccupationTiles<Tile>) {
    for (const tile of tiles.getAll()) {
      this.tileOccupation[tile.rx] = this.tileOccupation[tile.rx] || [];
      this.tileOccupation[tile.rx]![tile.ry] = new Set<Object>();
      this.emptyTiles.add(tile);
    }
  }

  occupyTileRange(tile: Tile, object: Object): void {
    const occupiedTiles = this.calculateTilesForGameObject(tile, object);
    occupiedTiles.forEach((occupiedTile) => this.occupyTile(occupiedTile, object));
    this._onChange.dispatch(this, { tiles: occupiedTiles, object, type: 'added' });
  }

  unoccupyTileRange(tile: Tile, object: Object): void {
    const occupiedTiles = this.calculateTilesForGameObject(tile, object);
    occupiedTiles.forEach((occupiedTile) => this.unoccupyTile(occupiedTile, object));
    this._onChange.dispatch(this, { tiles: occupiedTiles, object, type: 'removed' });
  }

  occupySingleTile(tile: Tile, object: Object): void {
    this.occupyTile(tile, object);
    this._onChange.dispatch(this, { tiles: [tile], object, type: 'added' });
  }

  unoccupySingleTile(tile: Tile, object: Object): void {
    this.unoccupyTile(tile, object);
    this._onChange.dispatch(this, { tiles: [tile], object, type: 'removed' });
  }

  calculateTilesForGameObject(tile: Tile, object: Object): Tile[] {
    return this.tiles.getInRectangle(tile, object.getFoundation());
  }

  occupyTile(tile: Tile, object: Object): void {
    const occupants = this.tileOccupation[tile.rx]?.[tile.ry];
    if (occupants) {
      occupants.add(object);
      this.emptyTiles.delete(tile);
      tile.landType = this.computeTileLandType(tile);
      tile.onBridgeLandType = this.computeOnBridgeLandType(tile);
    }
  }

  unoccupyTile(tile: Tile, object: Object): void {
    const occupants = this.tileOccupation[tile.rx]?.[tile.ry];
    if (occupants) {
      occupants.delete(object);
      if (!occupants.size) this.emptyTiles.add(tile);
      tile.landType = this.computeTileLandType(tile);
      tile.onBridgeLandType = this.computeOnBridgeLandType(tile);
    }
  }

  isTileOccupiedBy(tile: Tile, object: Object): boolean {
    return !!this.tileOccupation[tile.rx]?.[tile.ry]?.has(object);
  }

  computeTileLandType(tile: Tile): LandType {
    if (tile.landType === LandType.Rock) return LandType.Rock;
    const defaultLandType = getLandType(tile.terrainType);
    for (const object of this.tileOccupation[tile.rx]?.[tile.ry] ?? []) {
      if (object.isBuilding() && object.rules.wall) return LandType.Wall;
      if (object.isOverlay() && !object.isBridge() && !object.isBridgePlaceholder()) {
        if (object.getLandType() !== LandType.Clear) return object.getLandType();
      }
    }
    return defaultLandType;
  }

  computeOnBridgeLandType(tile: Tile): LandType | undefined {
    for (const object of this.tileOccupation[tile.rx]?.[tile.ry] ?? []) if (object.isOverlay() && object.isBridge()) return object.getLandType();
    return undefined;
  }

  getTileZone(tile: Tile, ignoreBridge = false): ZoneType {
    return getZoneType(ignoreBridge ? tile.landType : (tile.onBridgeLandType ?? tile.landType));
  }

  getBridgeOnTile(tile: Tile): Object | undefined {
    for (const object of this.tileOccupation[tile.rx]?.[tile.ry] ?? []) if (object.isOverlay() && object.isBridge()) return object;
    return undefined;
  }

  getObjectsOnTile(tile: Tile): Object[] {
    return [...(this.tileOccupation[tile.rx]?.[tile.ry] ?? [])];
  }

  getGroundObjectsOnTile(tile: Tile): Object[] {
    const objects: Object[] = [];
    for (const object of this.tileOccupation[tile.rx]?.[tile.ry] ?? []) if (!(object.isTechno() && !object.isBuilding() && object.zone === ZoneType.Air)) objects.push(object);
    return objects;
  }

  getAirObjectsOnTile(tile: Tile): Object[] {
    const objects: Object[] = [];
    for (const object of this.tileOccupation[tile.rx]?.[tile.ry] ?? []) if (object.isUnit() && object.zone === ZoneType.Air) objects.push(object);
    return objects;
  }

  getObjectsOnTileByLayer(tile: Tile, layer: LayerType): Object[] {
    if (layer === LayerType.Ground) return this.getGroundObjectsOnTile(tile);
    if (layer === LayerType.Air) return this.getAirObjectsOnTile(tile);
    if (layer === LayerType.All) return this.getObjectsOnTile(tile);
    throw new Error(`Unhandled layer type "${layer}"`);
  }

  getEmptyTiles(): Tile[] {
    return [...this.emptyTiles];
  }
}
