import { Coords } from '../Coords';
import { EventDispatcher, type EventLike } from '../../util/event';
import { rampHeights } from '../theater/rampHeights';
import { Vector3 } from '../math/Vector3';
import { Vector2 } from '../math/Vector2';
import { roundToDecimals } from '../../util/math';
import type { MapTilePosition3d } from '../map/TileTypes';

export interface ObjectPositionTile extends MapTilePosition3d {
  rampType: number;
  /** Truthy when a bridge occupies the tile (LandType or legacy boolean). */
  onBridgeLandType: unknown;
}

export interface ObjectPositionTiles<Tile extends ObjectPositionTile> {
  getByMapCoords(x: number, y: number): Tile | undefined;
  getPlaceholderTile(x: number, y: number): Tile;
}

export interface ObjectPositionTileOccupation<Tile extends ObjectPositionTile> {
  getBridgeOnTile(tile: Tile): unknown;
}

export interface ObjectPositionChange {
  tileChanged: boolean;
}

let __export_ObjectPosition: typeof l;
class l<Tile extends ObjectPositionTile = ObjectPositionTile> {
  private readonly tiles: ObjectPositionTiles<Tile>;
  private readonly tileOccupation: ObjectPositionTileOccupation<Tile>;
  private _worldPosition: Vector3;
  private _tile: Tile | undefined;
  private _tileOffset: Vector2;
  private _centerOffset: Vector2;
  desiredSubCell: number;
  private _tileElevation: number | undefined;
  private _absoluteElevation: number | undefined;
  private _computedTileElevation: number | undefined;
  private readonly _onPositionChange: EventDispatcher<ObjectPositionChange, l<Tile>>;

  get onPositionChange(): EventLike<ObjectPositionChange, l<Tile>> {
    return this._onPositionChange.asEvent();
  }

  get worldPosition(): Vector3 {
    return this._worldPosition;
  }

  get tile(): Tile | undefined {
    return this._tile;
  }

  set tile(tile: Tile | undefined) {
    const tileChanged = !!this._tile && tile !== this._tile;
    (this._tile = tile) &&
      (this.updateWorldPosition(tile, this._tileOffset),
      this._onPositionChange.dispatch(this, {
        tileChanged,
      }));
  }

  get tileElevation(): number {
    return this._tileElevation === undefined
      ? (this._computedTileElevation === undefined && (this._computedTileElevation = this.computeTileElevationFromWorldPos()),
        this._computedTileElevation)
      : this._tileElevation;
  }

  set tileElevation(elevation: number | undefined) {
    ((this._absoluteElevation = undefined),
      (this._tileElevation = elevation),
      this._tile &&
        (this.updateWorldPosition(this._tile, this._tileOffset),
        this._onPositionChange.dispatch(this, {
          tileChanged: false,
        })));
  }

  get subCell(): number {
    if (!this._tileOffset.x && !this._tileOffset.y) return 0;
    const x = Math.sign(this._tileOffset.x / Coords.LEPTONS_PER_TILE - 0.5);
    const y = Math.sign(this._tileOffset.y / Coords.LEPTONS_PER_TILE - 0.5);
    return x && y ? y + 1 + (x + 1) / 2 + 1 : 0;
  }

  set subCell(subCell: number) {
    ((this._tileOffset = this.computeSubCellOffset(subCell)),
      (this.desiredSubCell = subCell),
      this._tile &&
        (this.updateWorldPosition(this._tile, this._tileOffset),
        this._onPositionChange.dispatch(this, {
          tileChanged: false,
        })));
  }

  constructor(tiles: ObjectPositionTiles<Tile>, tileOccupation: ObjectPositionTileOccupation<Tile>) {
    ((this.tiles = tiles),
      (this.tileOccupation = tileOccupation),
      (this._worldPosition = new Vector3()),
      (this._tileOffset = new Vector2()),
      (this._centerOffset = new Vector2()),
      (this.desiredSubCell = 0),
      (this._tileElevation = 0),
      (this._onPositionChange = new EventDispatcher()));
  }

  getTileOffset(): Vector2 {
    return this._tileOffset.clone() as Vector2;
  }

  setTileOffset(offset: ThreeVector2Like) {
    (this._tileOffset.copy(offset),
      this._tile &&
        (this.updateWorldPosition(this._tile, this._tileOffset),
        this._onPositionChange.dispatch(this, {
          tileChanged: false,
        })));
  }

  setCenterOffset(offset: ThreeVector2Like) {
    (this._centerOffset.copy(offset),
      this._tile &&
        (this.updateWorldPosition(this._tile, this._tileOffset),
        this._onPositionChange.dispatch(this, {
          tileChanged: false,
        })));
  }

  getMapPosition(): Vector2 | undefined {
    if (this._tile)
      return new Vector2(
        this._tile.rx * Coords.LEPTONS_PER_TILE + this._tileOffset.x + this._centerOffset.x,
        this._tile.ry * Coords.LEPTONS_PER_TILE + this._tileOffset.y + this._centerOffset.y,
      );
    return undefined;
  }

  getBridgeBelow(): unknown {
    return this._tile?.onBridgeLandType ? this.tileOccupation.getBridgeOnTile(this._tile) : undefined;
  }

  moveToTileCell(tile: Tile, subCell = 0) {
    if (!this._tile) throw new Error('Tile is not set');
    const tileChanged = tile !== this._tile;
    ((this._tile = tile),
      (this._tileOffset = this.computeSubCellOffset(subCell)),
      (this.desiredSubCell = subCell),
      this.updateWorldPosition(tile, this._tileOffset),
      this._onPositionChange.dispatch(this, {
        tileChanged,
      }));
  }

  moveToTileCoords(x: number, y: number, allowPlaceholder = false) {
    const tileX = Math.floor(x);
    const tileY = Math.floor(y);
    const tileChanged = !this._tile || this._tile.rx !== tileX || this._tile.ry !== tileY;
    if (tileChanged) {
      let tile = this.tiles.getByMapCoords(tileX, tileY);
      if (!tile) {
        if (!allowPlaceholder) throw new RangeError(`Attempted move to a non-existent tile: [${tileX},${tileY}]`);
        tile = this.tiles.getPlaceholderTile(tileX, tileY);
      }
      this._tile = tile;
    }
    const tile = this._tile as Tile;
    (this._tileOffset.set((x - tileX) * Coords.LEPTONS_PER_TILE, (y - tileY) * Coords.LEPTONS_PER_TILE),
      this.updateWorldPosition(tile, this._tileOffset),
      this._onPositionChange.dispatch(this, {
        tileChanged,
      }));
  }

  moveToLeptons(position: Pick<ThreeVector2Like, 'x' | 'y'>, allowPlaceholder = false) {
    this.moveToTileCoords(position.x / Coords.LEPTONS_PER_TILE, position.y / Coords.LEPTONS_PER_TILE, allowPlaceholder);
  }

  moveByLeptons(x: number, y: number, allowPlaceholder = false) {
    if (!this._tile) throw new Error('Tile is not set');
    this.moveToTileCoords(
      this._tile.rx + (this._tileOffset.x + x) / Coords.LEPTONS_PER_TILE,
      this._tile.ry + (this._tileOffset.y + y) / Coords.LEPTONS_PER_TILE,
      allowPlaceholder,
    );
  }

  moveByLeptons3(offset: Pick<ThreeVector3Like, 'x' | 'y' | 'z'>, allowPlaceholder = false) {
    const worldElevation = this._worldPosition.y;
    (this.moveByLeptons(offset.x, offset.z, allowPlaceholder), this.setAbsoluteElevationWorld(worldElevation + offset.y));
  }

  setAbsoluteElevationWorld(elevation: number) {
    ((this._absoluteElevation = elevation),
      (this._tileElevation = undefined),
      this._tile &&
        (this.updateWorldPosition(this._tile, this._tileOffset),
        this._onPositionChange.dispatch(this, {
          tileChanged: false,
        })));
  }

  computeSubCellOffset(subCell: number): Vector2 {
    let offset = { width: 0, height: 0 };
    if (subCell) {
      const x = ((subCell - 1) % 2) * 2 - 1;
      const y = 2 * Math.floor((subCell - 1) / 2) - 1;
      offset = {
        width: (x * Coords.LEPTONS_PER_TILE) / 4,
        height: (y * Coords.LEPTONS_PER_TILE) / 4,
      };
    }
    const center = Coords.LEPTONS_PER_TILE / 2;
    return new Vector2(center + offset.width, center + offset.height);
  }

  interpolateRampHeight(x: number, y: number, rampType: number): number {
    const ramp = rampHeights[rampType];
    const top = ramp[1];
    const bottom = ramp[0];
    return top * (1 - x) * (1 - y) + ramp[2] * x * (1 - y) + bottom * (1 - x) * y + ramp[3] * x * y;
  }

  private updateWorldPosition(tile: Tile, tileOffset: Pick<ThreeVector2Like, 'x' | 'y'>) {
    const x = tileOffset.x + this._centerOffset.x;
    const y = tileOffset.y + this._centerOffset.y;
    const tileX = x / Coords.LEPTONS_PER_TILE;
    const tileY = y / Coords.LEPTONS_PER_TILE;
    let elevation: number | undefined;
    if (this._tileElevation !== undefined) {
      let rampElevation = 0;
      (tile.rampType !== 0 && (rampElevation = this.interpolateRampHeight(tileX, tileY, tile.rampType)),
        (elevation = Coords.tileHeightToWorld(tile.z + rampElevation + this._tileElevation)));
    } else elevation = this._absoluteElevation;
    (this._worldPosition.set(tile.rx * Coords.LEPTONS_PER_TILE + x, elevation as number, tile.ry * Coords.LEPTONS_PER_TILE + y),
      this._tileElevation === undefined && (this._computedTileElevation = this.computeTileElevationFromWorldPos()));
  }

  private computeTileElevationFromWorldPos(): number {
    if (!this._tile) return 0;
    const elevation = roundToDecimals(Coords.worldToTileHeight(this._worldPosition.y), 14);
    const x = (this._tileOffset.x + this._centerOffset.x) / Coords.LEPTONS_PER_TILE;
    const y = (this._tileOffset.y + this._centerOffset.y) / Coords.LEPTONS_PER_TILE;
    let rampElevation = 0;
    return (
      this._tile.rampType !== 0 && (rampElevation = this.interpolateRampHeight(x, y, this._tile.rampType)),
      elevation - this._tile.z - rampElevation
    );
  }

  clone(): l<Tile> {
    const position = new l(this.tiles, this.tileOccupation);
    return (
      (position._worldPosition = this._worldPosition.clone() as Vector3),
      (position._tile = this._tile),
      (position._tileOffset = this._tileOffset.clone() as Vector2),
      (position._centerOffset = this._centerOffset.clone() as Vector2),
      (position._tileElevation = this._tileElevation),
      (position._absoluteElevation = this._absoluteElevation),
      (position._computedTileElevation = this._computedTileElevation),
      position
    );
  }
}
__export_ObjectPosition = l;
export { __export_ObjectPosition as ObjectPosition };
