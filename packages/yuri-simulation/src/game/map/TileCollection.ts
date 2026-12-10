import { type Tile as MapFileTile } from '../../data/MapFile';
import { getLandType, LandType } from '../type/LandType';
import { TerrainType } from '../../engine/type/TerrainType';
import { isNotNullOrUndefined } from '../../util/typeGuard';

export type TileDirectionValue = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7;

export enum TileDirection {
  Top = 0,
  TopLeft = 1,
  TopRight = 2,
  Left = 3,
  Right = 4,
  BottomLeft = 5,
  Bottom = 6,
  BottomRight = 7,
}

export interface TileCollectionTile extends MapFileTile {
  terrainType: TerrainType;
  landType: LandType;
  onBridgeLandType: LandType | undefined;
  rampType: number;
  id: string;
  occluded: boolean;
  tag?: unknown;
}

interface TileSize {
  width: number;
  height: number;
}

interface TileRadarColor {
  clone(): TileRadarColor;
  multiplyScalar(value: number): TileRadarColor;
}

interface TileImage {
  terrainType: TerrainType;
  rampType: number;
  height: number;
  radarLeft: TileRadarColor;
}

interface TileSets {
  getTileImage(tileNum: number, subTile: number, mapRandom: (minimum: number, maximum: number) => number): TileImage;
  isCliffTile(tileNum: number): boolean;
  isHighBridgeBoundaryTile(tileNum: number): boolean;
}

interface TileGeneralRules {
  cliffBackImpassability: number;
}

let __export_TileCollection: typeof i;
class i {
  declare tileSets: TileSets;
  declare generalRules: TileGeneralRules;
  declare rSize: TileSize;
  declare dSize: TileSize;
  declare tilesByRxy: Array<TileCollectionTile | undefined>;
  declare tilesByDxy: Array<TileCollectionTile | undefined>;
  declare tiles: TileCollectionTile[];
  declare bridgeSetTiles: TileCollectionTile[];
  declare minTileHeight: number;
  declare maxTileHeight: number;
  declare cutoffTileHeight: number;

  constructor(mapTiles: MapFileTile[], tileSets: TileSets, generalRules: TileGeneralRules, mapRandom: (minimum: number, maximum: number) => number) {
    ((this.tileSets = tileSets), (this.generalRules = generalRules));
    const mapSize = (this.rSize = { width: 0, height: 0 });
    const displaySize = (this.dSize = { width: 0, height: 0 });
    for (let index = 0, length = mapTiles.length; index < length; ++index)
      ((mapSize.width = Math.max(mapSize.width, mapTiles[index].rx)),
        (mapSize.height = Math.max(mapSize.height, mapTiles[index].ry)),
        (displaySize.width = Math.max(displaySize.width, mapTiles[index].dx)),
        (displaySize.height = Math.max(displaySize.height, mapTiles[index].dy)));
    (mapSize.width++, mapSize.height++, displaySize.width++, displaySize.height++);
    const tilesByMapCoords = (this.tilesByRxy = new Array(mapSize.width * mapSize.height));
    tilesByMapCoords.fill(undefined);
    const tilesByDisplayCoords = (this.tilesByDxy = new Array(displaySize.width * displaySize.height));
    tilesByDisplayCoords.fill(undefined);
    const tiles = (this.tiles = new Array(mapTiles.length));
    const cliffTiles: TileCollectionTile[] = [];
    this.bridgeSetTiles = [];
    const bridgeSetTiles = this.bridgeSetTiles;
    const terrainTypes = new Set<string | number>(Object.values(TerrainType) as Array<string | number>);
    this.minTileHeight = Number.POSITIVE_INFINITY;
    for (let index = (this.maxTileHeight = 0), length = mapTiles.length; index < length; ++index) {
      const mapTile = mapTiles[index];
      const image = tileSets.getTileImage(mapTile.tileNum, mapTile.subTile, mapRandom);
      const terrainType = image.terrainType;
      if (!terrainTypes.has(terrainType)) throw new Error(`Tile (${mapTile.rx}, ${mapTile.ry}) has unknown terrain type "${terrainType}"`);
      const tile: TileCollectionTile = {
        ...mapTile,
        terrainType,
        landType: getLandType(terrainType),
        onBridgeLandType: undefined,
        rampType: image.rampType,
        id: mapTile.rx + '_' + mapTile.ry,
        occluded: false,
      };
      const { rx, ry, dx, dy } = tile;
      ((tiles[index] = tile),
        (tilesByMapCoords[rx + ry * mapSize.width] = tile),
        (tilesByDisplayCoords[dx + dy * displaySize.width] = tile),
        (this.minTileHeight = Math.min(this.minTileHeight, tile.z)),
        (this.maxTileHeight = Math.max(this.maxTileHeight, tile.z)),
        (image.height !== 4 || (tile.terrainType !== TerrainType.Cliff && !tileSets.isCliffTile(tile.tileNum)) || cliffTiles.push(tile)),
        tileSets.isHighBridgeBoundaryTile(mapTile.tileNum) && bridgeSetTiles.push(tile));
    }
    (this.computeLandBehindCliffTiles(cliffTiles), (this.cutoffTileHeight = this.computeCutoffTileHeight()));
  }

  computeLandBehindCliffTiles(cliffTiles: TileCollectionTile[]): void {
    if (!(this.generalRules.cliffBackImpassability < 2)) {
      const offsets = [
        [-2, -2],
        [-1, -1],
        [-1, 1],
        [1, -1],
        [0, 1],
        [1, 0],
      ];
      cliffTiles.forEach((cliffTile) => {
        for (const [rxOffset, ryOffset] of offsets) {
          const tile = this.getByMapCoords(cliffTile.rx + rxOffset, cliffTile.ry + ryOffset);
          tile &&
            4 <= cliffTile.z - tile.z &&
            tile.terrainType !== TerrainType.Cliff &&
            tile.terrainType !== TerrainType.Rough &&
            (tile.landType = LandType.Rock);
        }
      });
    }
  }

  getTileRadarColor(tile: Pick<TileCollectionTile, 'tileNum' | 'subTile'>): TileRadarColor {
    const image = this.tileSets.getTileImage(tile.tileNum, tile.subTile, () => 0);
    return image.radarLeft.clone().multiplyScalar(0.5);
  }

  getAll(): TileCollectionTile[] { return [...this.tiles]; }

  forEach(callback: (tile: TileCollectionTile, index: number) => void): void {
    for (let index = 0, length = this.tiles.length; index < length; ++index) callback(this.tiles[index], index);
  }

  reduce<Value>(callback: (value: Value, tile: TileCollectionTile) => Value, initialValue: Value): Value {
    let value = initialValue;
    this.forEach((tile) => {
      value = callback(value, tile);
    });
    return value;
  }

  getMinTileHeight(): number { return this.minTileHeight; }
  getMaxTileHeight(): number { return this.maxTileHeight; }
  getCutoffTileHeight(): number { return this.cutoffTileHeight; }

  computeCutoffTileHeight(): number {
    const width = this.dSize.width - 1;
    let height = this.dSize.height - 1;
    let cutoffHeight = 0;
    let empty = true;
    for (; empty && 0 < height; ) {
      for (let widthIndex = 1; widthIndex < width - 3; widthIndex++) {
        const tile = this.getByDisplayCoords(widthIndex, height);
        tile && ((empty = false), tile.z > cutoffHeight && (cutoffHeight = tile.z));
      }
      empty && height--;
    }
    return cutoffHeight;
  }

  getAllBridgeSetTiles(): TileCollectionTile[] { return this.bridgeSetTiles; }

  getAllNeighbourTiles(tile: Pick<TileCollectionTile, 'rx' | 'ry'>): TileCollectionTile[] {
    const { rx, ry } = tile;
    return [
      this.getByMapCoords(rx + 1, ry + 1),
      this.getByMapCoords(rx - 1, ry - 1),
      this.getByMapCoords(rx - 1, ry + 1),
      this.getByMapCoords(rx + 1, ry - 1),
      this.getByMapCoords(rx, ry + 1),
      this.getByMapCoords(rx + 1, ry),
      this.getByMapCoords(rx - 1, ry),
      this.getByMapCoords(rx, ry - 1),
    ].filter(isNotNullOrUndefined);
  }

  getNeighbourTile(tile: Pick<TileCollectionTile, 'rx' | 'ry'>, direction: TileDirectionValue): TileCollectionTile | undefined {
    const { rx, ry } = tile;
    switch (direction) {
      case TileDirection.Bottom: return this.getByMapCoords(rx + 1, ry + 1);
      case TileDirection.Top: return this.getByMapCoords(rx - 1, ry - 1);
      case TileDirection.Left: return this.getByMapCoords(rx - 1, ry + 1);
      case TileDirection.Right: return this.getByMapCoords(rx + 1, ry - 1);
      case TileDirection.BottomLeft: return this.getByMapCoords(rx, ry + 1);
      case TileDirection.BottomRight: return this.getByMapCoords(rx + 1, ry);
      case TileDirection.TopLeft: return this.getByMapCoords(rx - 1, ry);
      case TileDirection.TopRight: return this.getByMapCoords(rx, ry - 1);
      default: throw new Error('Invalid direction');
    }
  }

  getByDisplayCoords(dx: number, dy: number): TileCollectionTile | undefined {
    if (!(dx >= this.dSize.width || dy >= this.dSize.height)) return this.tilesByDxy[dx + dy * this.dSize.width];
  }

  getByMapCoords(rx: number, ry: number): TileCollectionTile | undefined {
    if (!(rx >= this.rSize.width || ry >= this.rSize.height)) return this.tilesByRxy[rx + ry * this.rSize.width];
  }

  getMapSize(): TileSize { return this.rSize; }
  getDisplaySize(): TileSize { return this.dSize; }

  getInRectangle(position: Pick<TileCollectionTile, 'rx' | 'ry'> | { x: number; y: number; width: number; height: number }, foundation?: { width: number; height: number }): TileCollectionTile[] {
    let rx: number;
    let ry: number;
    let width: number;
    let height: number;
    foundation
      ? ((rx = (position as Pick<TileCollectionTile, 'rx'>).rx), (ry = (position as Pick<TileCollectionTile, 'ry'>).ry), (width = foundation.width), (height = foundation.height))
      : ((rx = (position as { x: number }).x), (ry = (position as { y: number }).y), (width = (position as { width: number }).width), (height = (position as { height: number }).height));
    const tiles: TileCollectionTile[] = [];
    for (let x = 0; x < width; x++)
      for (let y = 0; y < height; y++) {
        const tile = this.getByMapCoords(rx + x, ry + y);
        tile && tiles.push(tile);
      }
    return tiles;
  }

  getPlaceholderTile(rx: number, ry: number): TileCollectionTile {
    const firstTile = this.tiles[0];
    const offset = firstTile.dx - firstTile.rx + firstTile.ry + 1;
    return {
      rx,
      ry,
      dx: rx - ry + offset - 1,
      dy: rx + ry - offset - 1,
      z: 0,
      id: rx + '_' + ry,
      landType: LandType.Rock,
      terrainType: TerrainType.Rock1,
      rampType: 0,
      subTile: 0,
      tileNum: 0,
      occluded: false,
      onBridgeLandType: undefined,
    };
  }
}
__export_TileCollection = i;
export { __export_TileCollection as TileCollection };
