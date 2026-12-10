import { TheaterType } from '../../engine/TheaterType';
import { LandType } from '../type/LandType';
import { SpeedType } from '../type/SpeedType';
import type { Bridges } from './Bridges';
import type { TileCollection, TileCollectionTile } from './TileCollection';
import type { TileOccupation, TileOccupationObject } from './TileOccupation';
import { isWithinNativeMapSize, matchesNativeHighBridge, NativeMovementZones, NativeTerrainClass, type NativeBridgeRecord, type NativeZoneCell,
  type NativeZoneCellPosition } from './NativeMovementZones';

interface MapZoneRules {
  getLandRules(land: LandType): { getSpeedModifier(speed: SpeedType): number };
}

const startSubTiles = [7, 7, -1, 7, 7, -1, 4, 4, 4, 4, 4, 2, 2, 2, 2, 2];
const endSubTiles = [-1, -1, 4, -1, -1, 2, 4, 4, 4, 4, 4, 2, 2, 2, 2, 2];
const eastWestStarts = new Set([0, 1, 6, 7, 8, 9, 10]);

/** Live inputs to the retained Map+68 plane and bridge record table. */
export class NativeMovementZoneMap {
  readonly zones: NativeMovementZones;
  private readonly bridgeTileOffsets: number[];
  private readonly bridgeCells = new Set<TileCollectionTile>();
  private readonly bridgeTiles: TileCollectionTile[];
  private bridgeRecords: NativeBridgeRecord[];
  private readonly bridgeChanges: Array<{ cell: NativeZoneCellPosition; added: boolean }> = [];
  private bridgeDirty = false;
  private readonly onOccupationChange = ({ object, tiles, type }: {
    object: TileOccupationObject;
    tiles: readonly NativeZoneCellPosition[];
    type: 'added' | 'removed';
  }): void => {
    if (object.isBridge?.()) this.bridgeDirty = true;
    const origin = tiles[0];
    if (origin && object.isHighBridge?.()) {
      const eastWest = !!object.isXBridge?.();
      this.bridgeChanges.push({ cell: { rx: origin.rx + Number(!eastWest), ry: origin.ry + Number(eastWest) }, added: type === 'added' });
    }
    if (!object.isOverlay?.() && !object.isTerrain?.() && !(object.isBuilding?.() && object.rules.wall)) return;
    for (const { rx, ry } of tiles) {
      const tile = this.tiles.getByMapCoords(rx, ry);
      if (tile) this.zones.updateCell(this.readCell(tile));
    }
  };

  constructor(private readonly size: { width: number; height: number }, private readonly tiles: InstanceType<typeof TileCollection>,
    private readonly occupation: TileOccupation, private readonly bridges: Bridges, private readonly rules: MapZoneRules,
    private readonly theater: TheaterType) {
    const tileSets = bridges.tileSets;
    this.bridgeTileOffsets = ['BridgeSet', 'WoodBridgeSet']
      .map(name => tileSets.getGeneralValue(name)).filter(set => set > 0)
      .map(set => tileSets.getTileNumFromSet(set));
    this.bridgeTiles = tiles.getAll().filter(tile => isWithinNativeMapSize(size, tile) && this.highBridgeOffset(tile) !== undefined)
      .sort((a, b) => (a.rx + a.ry) - (b.rx + b.ry) || a.rx - b.rx);
    this.collectBridgeCells();
    this.bridgeRecords = this.readBridgeRecords();
    this.zones = new NativeMovementZones(size, tiles.getAll().map(tile => this.readCell(tile)), this.bridgeRecords);
    occupation.onChange.subscribe(this.onOccupationChange);
  }

  updateBridgeRecords(): void {
    if (!this.bridgeDirty) return;
    const previous = [...this.bridgeCells];
    this.collectBridgeCells();
    for (const tile of previous) if (!this.bridgeCells.has(tile)) this.zones.updateCell(this.readCell(tile));
    for (const tile of this.bridgeCells) this.zones.updateCell(this.readCell(tile));
    if (this.bridgeChanges.length) {
      const currentGeometry = this.readBridgeRecords();
      const intactByStart = new Map(currentGeometry.map(record => [record.start, record.active]));
      // InvalidateBridgeZones 0x0056DAE0 deactivates every matching record
      // even when the TMP bridge deck remains and still has a matching end.
      for (const { cell, added } of this.bridgeChanges) {
        if (!this.bridgeRecords.some(record => matchesNativeHighBridge(record, cell, 3))) this.bridgeRecords = currentGeometry;
        for (const record of this.bridgeRecords) {
          if (matchesNativeHighBridge(record, cell, 3)) record.active = added && intactByStart.get(record.start) === true;
        }
      }
      this.bridgeChanges.length = 0;
      this.zones.setBridgeRecords(this.bridgeRecords);
    }
    this.bridgeDirty = false;
  }

  dispose(): void {
    this.occupation.onChange.unsubscribe(this.onOccupationChange);
  }

  private highBridgeOffset(tile: TileCollectionTile): number | undefined {
    const start = this.bridgeTileOffsets.find(start => tile.tileNum >= start && tile.tileNum < start + 16);
    return start === undefined ? undefined : tile.tileNum - start;
  }

  private collectBridgeCells(): void {
    this.bridgeCells.clear();
    // The Web overlays occupy a display strip starting one cell before the
    // authored anchor. Retail's structural bit spans four transverse cells.
    for (const { obj } of this.bridges.pieces) {
      if (!obj.isHighBridge() || obj.isDestroyed) continue;
      const eastWest = obj.isXBridge();
      for (let offset = -1; offset <= 2; offset++) {
        const tile = this.tiles.getByMapCoords(obj.tile.rx + (eastWest ? 0 : offset), obj.tile.ry + (eastWest ? offset : 0));
        if (tile) this.bridgeCells.add(tile);
      }
    }
  }

  private readBridgeRecords(): NativeBridgeRecord[] {
    const records: NativeBridgeRecord[] = [];
    for (const start of this.bridgeTiles) {
      const startOffset = this.highBridgeOffset(start)!;
      if (start.subTile !== startSubTiles[startOffset]) continue;
      const dx = Number(eastWestStarts.has(startOffset));
      const dy = 1 - dx;
      let active = true;
      for (let cell = this.tiles.getByMapCoords(start.rx + dx, start.ry + dy); cell && isWithinNativeMapSize(this.size, cell);
        cell = this.tiles.getByMapCoords(cell.rx + dx, cell.ry + dy)) {
        const offset = this.highBridgeOffset(cell);
        if (offset !== undefined) {
          if (endSubTiles[offset] === cell.subTile) {
            records.push({ start, end: cell, high: true, active });
            break;
          }
        } else if (!this.bridgeCells.has(cell)) active = false;
      }
    }
    return records;
  }

  private wheelSpeed(land: LandType): number {
    return this.rules.getLandRules(land).getSpeedModifier(SpeedType.Wheel);
  }

  private readCell(tile: TileCollectionTile): NativeZoneCell {
    if (!isWithinNativeMapSize(this.size, tile)) {
      return { rx: tile.rx, ry: tile.ry, level: 0, reducedClass: NativeTerrainClass.Outside };
    }
    // RecalcZoneType's overlay answer (including Rubble=Ground) is terminal.
    const occupants = this.occupation.getObjectsOnTile(tile);
    let overlayClass = NativeTerrainClass.Outside;
    for (const object of occupants) {
      if (object.isBuilding?.() && object.rules.wall) {
        if (overlayClass !== NativeTerrainClass.Crushable) overlayClass = NativeTerrainClass.Wall;
        continue;
      }
      if (!object.isOverlay?.() || object.isBridge() || object.isBridgePlaceholder()) continue;
      const rules = object.rules;
      if (rules.crushable) overlayClass = NativeTerrainClass.Crushable;
      else if (rules.wall && overlayClass !== NativeTerrainClass.Crushable) overlayClass = NativeTerrainClass.Wall;
      else if ((overlayClass === NativeTerrainClass.Outside || overlayClass === NativeTerrainClass.Ground) &&
        (rules.isARock || this.wheelSpeed(rules.land ?? LandType.Clear) === 0)) overlayClass = NativeTerrainClass.Impassable;
      else if (rules.isRubble && overlayClass === NativeTerrainClass.Outside) overlayClass = NativeTerrainClass.Ground;
    }
    let reducedClass: NativeTerrainClass = overlayClass;
    if (overlayClass === NativeTerrainClass.Outside) {
      const land = tile.onBridgeLandType !== undefined && !this.bridgeCells.has(tile) ? tile.onBridgeLandType : tile.landType;
      const terrain = occupants.find(object => object.isTerrain?.());
      if (land === LandType.Water) reducedClass = NativeTerrainClass.Water;
      else if (land === LandType.Beach) reducedClass = NativeTerrainClass.Beach;
      else if (this.wheelSpeed(land) <= 0.01) reducedClass = NativeTerrainClass.Impassable;
      else if (terrain) {
        const key = this.theater === TheaterType.Snow ? 'SnowOccupationBits' : 'TemperateOccupationBits';
        const bits = terrain.rules.ini?.getNumber(key, 7) ?? 7;
        reducedClass = bits === 7 ? NativeTerrainClass.Wall : NativeTerrainClass.Building;
      } else reducedClass = NativeTerrainClass.Ground;
    }
    return { rx: tile.rx, ry: tile.ry, level: tile.z, reducedClass, structuralBridge: this.bridgeCells.has(tile),
      highBridgeLand: tile.landType !== LandType.Rock && this.highBridgeOffset(tile) !== undefined };
  }
}
