import * as TileCollectionModule from './TileCollection';
import type { TileDirectionValue } from './TileCollection';
import { BridgeOverlayTypes, OverlayBridgeType } from './BridgeOverlayTypes';
import type { BridgeManager, BridgeObject, BridgePiece, BridgeRepairPiece, BridgeSpec, BridgeTile } from './BridgeTypes';
import * as TileSetsModule from '../theater/TileSets';
import type { HighBridgeHeadTypeValue } from '../theater/TileSets';
import { DirectionalTileFinder } from './tileFinder/DirectionalTileFinder';
import { RadialTileFinder } from './tileFinder/RadialTileFinder';
import { Vector2 } from '../math/Vector2';
import type { HealthGame } from '../gameobject/trait/HealthTrait';

export enum BridgeHeadType {
  None,
  Start,
  End,
}

interface BridgeTileSetEntry {
  getRelativeTilePositions(): Array<{ rx: number; ry: number; subTile: number; z: number }>;
  index: number;
}

interface BridgeTileSets {
  getGeneralValue(name: string): number;
  getTileNumFromSet(setNum: number): number;
  getHighBridgeHeadType(index: number): HighBridgeHeadTypeValue | undefined;
  getOppositeHighBridgeHeadType(headType: HighBridgeHeadTypeValue): HighBridgeHeadTypeValue;
  getSetNum(tileNum: number): number;
  getTile(tileNum: number): BridgeTileSetEntry;
  isHighBridgeBoundaryTile(tileNum: number): boolean;
  isHighBridgeMiddleTile(tileNum: number): boolean;
}

interface BridgeTileCollection {
  getAllBridgeSetTiles(): BridgeTile[];
  getByMapCoords(rx: number, ry: number): BridgeTile | undefined;
  getNeighbourTile(tile: BridgeTile, direction: TileDirectionValue): BridgeTile;
}

interface BridgeTileOccupationChange {
  object: BridgeObject;
  type: 'added' | 'removed';
}

interface BridgeTileOccupation {
  getBridgeOnTile(tile: BridgeTile): BridgeObject | undefined;
  getGroundObjectsOnTile(tile: BridgeTile): BridgeObject[];
  onChange: {
    subscribe(listener: (change: BridgeTileOccupationChange) => void): void;
    unsubscribe(listener: (change: BridgeTileOccupationChange) => void): void;
  };
}

interface BridgeMapBounds {
  isWithinBounds(tile: BridgeTile): boolean;
}

interface BridgeRules {
  getOverlayName(overlayId: number): string;
}

export interface BridgeDamageGame extends HealthGame {
  destroyObject(object: BridgeObject, attacker: undefined): void;
}

export class Bridges implements BridgeManager {
  readonly pieces: Set<BridgePiece>;
  readonly piecesByTile: Map<BridgeTile, BridgePiece>;
  readonly handleTileOccupationUpdate: (change: BridgeTileOccupationChange) => void;
  private loadingAuthoredOverlays = false;

  constructor(
    readonly tileSets: BridgeTileSets,
    readonly tiles: BridgeTileCollection,
    readonly tileOccupation: BridgeTileOccupation,
    readonly mapBounds: BridgeMapBounds,
    readonly rules: BridgeRules,
  ) {
    this.pieces = new Set();
    this.piecesByTile = new Map();
    this.handleTileOccupationUpdate = ({ object, type }) => {
      if (object.isOverlay() && object.isBridge()) {
        const tile = object.tile;
        let piece = this.piecesByTile.get(tile);
        if (type === 'added') {
          if (piece) throw new Error(`A bridge piece already exists at tile (${tile.rx},${tile.ry})`);
          const adjacent = this.findBridgeAdjacentTiles(object);
          piece = {
            obj: object,
            prev: undefined,
            next: undefined,
            headType: this.computeHead(object, adjacent.prev, adjacent.next),
          };
          this.piecesByTile.set(tile, piece);
          this.pieces.add(piece);
          this.connectPiece(piece, adjacent.prev, adjacent.next);
          this.updateOverlayData(piece);
          if (piece.prev) this.updateOverlayData(piece.prev);
          if (piece.next) this.updateOverlayData(piece.next);
        } else {
          if (!piece) throw new Error(`Bridge piece was alredy removed at tile (${tile.rx},${tile.ry})`);
          const previous = piece.prev;
          const next = piece.next;
          this.disconnectPiece(piece);
          this.piecesByTile.delete(tile);
          this.pieces.delete(piece);
          if (previous) this.updateOverlayData(previous);
          if (next) this.updateOverlayData(next);
        }
      }
    };
    tileOccupation.onChange.subscribe(this.handleTileOccupationUpdate);
  }

  loadAuthoredOverlays(load: () => void): void {
    this.loadingAuthoredOverlays = true;
    try {
      load();
    } finally {
      this.loadingAuthoredOverlays = false;
    }
  }

  getPieceAtTile(tile: BridgeTile): BridgePiece | undefined {
    return this.piecesByTile.get(tile);
  }

  /** MapClass::ApplyDamageToCell advances the live piece and reports collapse. */
  applyDamageToCell(tile: BridgeTile, game: BridgeDamageGame): boolean {
    const bridge = this.tileOccupation.getBridgeOnTile(tile);
    const health = bridge?.healthTrait;
    if (!bridge || bridge.isDestroyed || !health) return false;
    const damage = health.getHitPoints() - Math.floor(health.maxHitPoints / 2);
    if (damage > 0) {
      health.inflictDamage(damage, undefined, game);
      const piece = this.getPieceAtTile(bridge.tile);
      if (piece) this.handlePieceHealthChange(piece);
      return false;
    }
    if (BridgeOverlayTypes.isLowBridgeHead(bridge.overlayId)) return false;
    game.destroyObject(bridge, undefined);
    return true;
  }

  handlePieceHealthChange(piece: BridgePiece | undefined): void {
    this.updateOverlayData(piece!);
    if (piece!.prev) this.updateOverlayData(piece!.prev);
    if (piece!.next) this.updateOverlayData(piece!.next);
  }

  findDominoPieces(piece: BridgePiece | undefined): BridgePiece[] {
    const dominoPieces: BridgePiece[] = [];
    let foundHead = false;
    let currentPiece = piece!.next;
    if (piece!.headType === BridgeHeadType.None || currentPiece) {
      while (currentPiece) {
        dominoPieces.push(currentPiece);
        if (currentPiece.headType !== BridgeHeadType.None) {
          foundHead = true;
          break;
        }
        currentPiece = currentPiece.next;
      }
    } else {
      foundHead = true;
    }
    if (foundHead) {
      foundHead = false;
      dominoPieces.length = 0;
      currentPiece = piece!.prev;
      if (piece!.headType === BridgeHeadType.None || currentPiece) {
        while (currentPiece) {
          dominoPieces.push(currentPiece);
          if (currentPiece.headType !== BridgeHeadType.None) {
            foundHead = true;
            break;
          }
          currentPiece = currentPiece.prev;
        }
      } else {
        foundHead = true;
      }
      if (foundHead) return [];
    }
    return dominoPieces;
  }

  findBridgeAdjacentTiles(object: BridgeObject): { next: BridgeTile | undefined; prev: BridgeTile | undefined } {
    const isXBridge = object.isXBridge();
    const direction = new Vector2(Number(isXBridge), Number(!isXBridge));
    const position = new Vector2(object.tile.rx, object.tile.ry);
    const prevPosition = position.clone().sub(direction);
    const nextPosition = position.clone().add(direction);
    return {
      prev: this.tiles.getByMapCoords(prevPosition.x, prevPosition.y),
      next: this.tiles.getByMapCoords(nextPosition.x, nextPosition.y),
    };
  }

  connectPiece(piece: BridgePiece, prevTile: BridgeTile | undefined, nextTile: BridgeTile | undefined): void {
    if (prevTile) {
      piece.prev = this.getPieceAtTile(prevTile);
      if (piece.prev) piece.prev.next = piece;
    }
    if (nextTile) {
      piece.next = this.getPieceAtTile(nextTile);
      if (piece.next) piece.next.prev = piece;
    }
  }

  disconnectPiece(piece: BridgePiece): void {
    if (piece.next) {
      piece.next.prev = undefined;
      piece.next = undefined;
    }
    if (piece.prev) {
      piece.prev.next = undefined;
      piece.prev = undefined;
    }
  }

  computeHead(object: BridgeObject, prevTile: BridgeTile | undefined, nextTile: BridgeTile | undefined): BridgeHeadType {
    if (object.isHighBridge()) {
      const height = object.tile.z + object.tileElevation;
      return prevTile?.z === height ? BridgeHeadType.Start : nextTile?.z === height ? BridgeHeadType.End : BridgeHeadType.None;
    }
    return BridgeOverlayTypes.isLowBridgeHead(object.overlayId)
      ? BridgeOverlayTypes.isLowBridgeHeadStart(object.overlayId)
        ? BridgeHeadType.Start
        : BridgeHeadType.End
      : BridgeHeadType.None;
  }

  updateOverlayData(piece: BridgePiece): void {
    const object = piece.obj;
    const isHighBridge = object.isHighBridge();
    // The retail map reader copies the authored OverlayDataPack frame into each cell.
    // Register the entire deck topology before letting later damage or repair change it.
    if (isHighBridge && this.loadingAuthoredOverlays) return;
    let updateName = false;
    const isXBridge = object.isXBridge();
    const bridgeType = BridgeOverlayTypes.getOverlayBridgeType(object.overlayId);
    if (BridgeOverlayTypes.isLowBridgeHead(object.overlayId)) {
      let value = 0;
      const damaged = (object.healthTrait?.health ?? 100) <= 50;
      if (BridgeOverlayTypes.isLowBridgeHeadStart(object.overlayId)) {
        value = isXBridge ? 20 : 22;
        if (!piece.next || damaged) value++;
      } else {
        value = isXBridge ? 18 : 24;
        if (!piece.prev || damaged) value++;
      }
      object.overlayId =
        (bridgeType === OverlayBridgeType.Wood
          ? BridgeOverlayTypes.minLowBridgeWoodId
          : BridgeOverlayTypes.minLowBridgeConcreteId) + value;
      object.value = value;
      updateName = true;
    } else {
      let previousConnected = !!piece.prev;
      let nextConnected = !!piece.next;
      let previousDamaged = (piece.prev?.obj.healthTrait?.health ?? 100) <= 50;
      let nextDamaged = (piece.next?.obj.healthTrait?.health ?? 100) <= 50;
      if (isHighBridge && (!previousConnected || !nextConnected)) {
        const adjacent = this.findBridgeAdjacentTiles(object);
        previousConnected ||= this.hasPermanentDeck(object, adjacent.prev, isXBridge, bridgeType);
        nextConnected ||= this.hasPermanentDeck(object, adjacent.next, isXBridge, bridgeType);
      }
      const damaged = (object.healthTrait?.health ?? 100) <= 50;
      let value: number;
      if (piece.headType !== BridgeHeadType.None) {
        if (piece.headType === BridgeHeadType.Start) {
          if (nextConnected) {
            value = damaged ? 6 : nextDamaged ? 5 : 0;
          } else {
            value = isXBridge ? 8 : 7;
          }
        } else if (previousConnected) {
          value = damaged ? 6 : previousDamaged ? 4 : 0;
        } else {
          value = isXBridge ? 7 : 8;
        }
      } else {
        if (!isXBridge) {
          [previousConnected, nextConnected] = [nextConnected, previousConnected];
          [previousDamaged, nextDamaged] = [nextDamaged, previousDamaged];
        }
        if (previousConnected && nextConnected) {
          value = damaged || (previousDamaged && nextDamaged) ? 6 : previousDamaged ? 4 : nextDamaged ? 5 : 0;
        } else {
          value = previousConnected ? 8 : nextConnected ? 7 : 0;
        }
      }
      if (!isXBridge) value += 9;
      if (isHighBridge) {
        object.value = value;
      } else {
        object.overlayId =
          (bridgeType === OverlayBridgeType.Wood
            ? BridgeOverlayTypes.minLowBridgeWoodId
            : BridgeOverlayTypes.minLowBridgeConcreteId) + value;
        object.value = value;
        updateName = true;
      }
    }
    if (updateName) object.name = this.rules.getOverlayName(object.overlayId);
  }

  private hasPermanentDeck(
    object: BridgeObject, tile: BridgeTile | undefined, isXBridge: boolean, bridgeType: OverlayBridgeType,
  ): boolean {
    if (tile?.z !== object.tile.z + object.tileElevation || !this.tileSets.isHighBridgeMiddleTile(tile.tileNum)) return false;
    const setName = bridgeType === OverlayBridgeType.Wood ? 'WoodBridgeSet' : 'BridgeSet';
    if (this.tileSets.getSetNum(tile.tileNum) !== this.tileSets.getGeneralValue(setName)) return false;
    const direction = isXBridge ? TileSetsModule.HighBridgeHeadType.MiddleTlBr : TileSetsModule.HighBridgeHeadType.MiddleTrBl;
    return this.tileSets.getHighBridgeHeadType(this.tileSets.getTile(tile.tileNum).index) === direction;
  }

  findClosestBridgeSpec(tile: BridgeTile): BridgeSpec | undefined {
    const tileFinder = new RadialTileFinder(
      this.tiles,
      this.mapBounds,
      tile,
      { width: 1, height: 1 },
      1,
      3,
      (candidate) => {
        if (candidate.z !== tile.z) return false;
        const bridge = this.tileOccupation.getBridgeOnTile(candidate);
        return (
          !(!bridge?.isLowBridge() || this.getPieceAtTile(bridge.tile)?.headType === BridgeHeadType.None) ||
          this.tileSets.isHighBridgeBoundaryTile(candidate.tileNum)
        );
      },
      false,
    );
    let closestTile = tileFinder.getNextTile();
    if (!closestTile) return undefined;

    let start: BridgeTile;
    let bridgeType: OverlayBridgeType;
    let isXBridge: boolean;
    let isStart: boolean;
    let highBridgeHeadType: HighBridgeHeadTypeValue | undefined;
    const isHigh = !this.tileOccupation.getBridgeOnTile(closestTile);
    if (isHigh) {
      const boundary = this.findHighBridgeBoundary(closestTile);
      if (!boundary) return undefined;
      start = boundary.tile;
      bridgeType = OverlayBridgeType.Concrete;
      if (this.tileSets.getSetNum(closestTile.tileNum) === this.tileSets.getGeneralValue('WoodBridgeSet')) {
        bridgeType = OverlayBridgeType.Wood;
      }
      isXBridge =
        boundary.headType === TileSetsModule.HighBridgeHeadType.TopLeft ||
        boundary.headType === TileSetsModule.HighBridgeHeadType.BottomRight;
      isStart =
        boundary.headType === TileSetsModule.HighBridgeHeadType.TopLeft ||
        boundary.headType === TileSetsModule.HighBridgeHeadType.TopRight;
      highBridgeHeadType = boundary.headType;
    } else {
      start = this.tileOccupation.getBridgeOnTile(closestTile)!.tile;
      const piece = this.getPieceAtTile(start);
      if (!piece) throw new Error('Bridge head is not defined');
      bridgeType = BridgeOverlayTypes.getOverlayBridgeType(piece.obj.overlayId);
      if (bridgeType === OverlayBridgeType.NotBridge) throw new Error('Expected a bridge type');
      isXBridge = piece.obj.isXBridge();
      isStart = piece.headType === BridgeHeadType.Start;
    }

    const directionX = Number(isXBridge) * (isStart ? 1 : -1);
    const directionY = Number(!isXBridge) * (isStart ? 1 : -1);
    let end: BridgeTile;
    if (isHigh) {
      closestTile = new DirectionalTileFinder(
        this.tiles,
        this.mapBounds,
        start,
        1,
        100,
        directionX,
        directionY,
        (candidate) => candidate.z === start.z && this.tileSets.isHighBridgeBoundaryTile(candidate.tileNum),
        false,
      ).getNextTile();
      const setNum = this.tileSets.getSetNum(start.tileNum);
      if (!closestTile || this.tileSets.getSetNum(closestTile.tileNum) !== setNum) return undefined;
      const boundary = this.findHighBridgeBoundary(closestTile);
      if (!boundary) return undefined;
      if (highBridgeHeadType !== this.tileSets.getOppositeHighBridgeHeadType(boundary.headType)) return undefined;
      end = boundary.tile;
    } else {
      let endPiece: BridgePiece | undefined;
      let distance = 1;
      while (!endPiece) {
        const candidate = this.tiles.getByMapCoords(start.rx + directionX * distance, start.ry + directionY * distance);
        if (!candidate) return undefined;
        const piece = this.getPieceAtTile(candidate);
        if (piece && piece.obj.isXBridge() !== isXBridge) return undefined;
        if (piece?.headType === (isStart ? BridgeHeadType.End : BridgeHeadType.Start)) endPiece = piece;
        distance++;
      }
      end = endPiece.obj.tile;
    }
    return {
      start: isStart ? start : end,
      end: isStart ? end : start,
      type: bridgeType,
      isHigh,
      isXBridge,
    };
  }

  findHighBridgeBoundary(tile: BridgeTile): { headType: HighBridgeHeadTypeValue; tile: BridgeTile } | undefined {
    const tileEntry = this.tileSets.getTile(tile.tileNum);
    const headType = this.tileSets.getHighBridgeHeadType(tileEntry.index);
    if (headType === undefined) {
      console.warn(`Couldn't find a valid bridge type for index "${tileEntry.index}" @ ${tile.rx},` + tile.ry);
      return undefined;
    }
    let offsetX = 0;
    let offsetY = 0;
    switch (headType) {
      case TileSetsModule.HighBridgeHeadType.TopLeft:
      case TileSetsModule.HighBridgeHeadType.MiddleTlBr:
        offsetX = 1;
        break;
      case TileSetsModule.HighBridgeHeadType.BottomRight:
        offsetX = -1;
        break;
      case TileSetsModule.HighBridgeHeadType.TopRight:
      case TileSetsModule.HighBridgeHeadType.MiddleTrBl:
        offsetY = 1;
        break;
      case TileSetsModule.HighBridgeHeadType.BottomLeft:
        offsetY = -1;
        break;
      default:
        throw new Error(`Unhandled head type "${headType}"`);
    }
    const relativeTiles = tileEntry.getRelativeTilePositions();
    const subTile = relativeTiles
      .filter((relativeTile) => relativeTile.z === 4)
      .sort(
        (left, right) =>
          100 * (offsetX ? offsetX * (right.rx - left.rx) : offsetY * (right.ry - left.ry)) +
          (offsetX ? left.ry - right.ry : left.rx - right.rx),
      )[0]!.subTile;
    const offsetRx = relativeTiles[subTile]!.rx - relativeTiles[tile.subTile]!.rx;
    const offsetRy = relativeTiles[subTile]!.ry - relativeTiles[tile.subTile]!.ry;
    const boundaryTile = this.tiles.getByMapCoords(tile.rx + offsetRx, tile.ry + offsetRy);
    if (boundaryTile) {
      if (boundaryTile.subTile === subTile && boundaryTile.tileNum === tile.tileNum) {
        return { tile: boundaryTile, headType };
      }
      console.warn('Found invalid bridge boundary tile. ' + `(${tile.rx},${tile.ry})+(${offsetRx},${offsetRy})`);
    }
    return undefined;
  }

  canBeRepaired(spec: BridgeSpec): boolean {
    const tileFinder = this.createBridgePieceTileFinder(
      spec,
      (tile) => !(this.getPieceAtTile(tile) || (this.tileSets.isHighBridgeMiddleTile(tile.tileNum) && tile.z === spec.start.z)),
    );
    let foundTile = false;
    let tile: BridgeTile | undefined;
    const direction = spec.start.rx !== spec.end.rx ? TileCollectionModule.TileDirection.BottomLeft : TileCollectionModule.TileDirection.BottomRight;
    while ((tile = tileFinder.getNextTile())) {
      foundTile = true;
      const strip = this.getAllocatedBridgeStrip(tile, direction);
      if (spec.isHigh) {
        if (
          strip.some((candidate) =>
            this.tileOccupation.getGroundObjectsOnTile(candidate).some((object) => object.isBuilding() && !object.rules.invisibleInGame),
          )
        )
          return false;
      } else if (
        strip.some((candidate) =>
          this.tileOccupation
            .getGroundObjectsOnTile(candidate)
            .some((object) => !(object.isUnit() || object.isSmudge() || (object.isOverlay() && object.isBridgePlaceholder()))),
        )
      ) {
        return false;
      }
    }
    return foundTile;
  }

  getPieceTiles(piece: BridgePiece | undefined): BridgeTile[] {
    const tile = piece!.obj.tile;
    const direction = piece!.obj.isXBridge() ? TileCollectionModule.TileDirection.BottomLeft : TileCollectionModule.TileDirection.BottomRight;
    return this.getAllocatedBridgeStrip(tile, direction);
  }

  private getAllocatedBridgeStrip(tile: BridgeTile, direction: TileCollectionModule.TileDirection): BridgeTile[] {
    // Stock campaign bridges can straddle the allocated diamond edge.
    const strip = [tile];
    const middleTile = this.tiles.getNeighbourTile(tile, direction);
    if (middleTile) {
      strip.push(middleTile);
      const endTile = this.tiles.getNeighbourTile(middleTile, direction);
      if (endTile) strip.push(endTile);
    }
    return strip;
  }

  findMapHighBridgeHeadTiles(): Set<BridgeTile> {
    const bridgeSetTiles = this.tiles.getAllBridgeSetTiles();
    const headTiles = new Set<BridgeTile>();
    for (const tile of bridgeSetTiles) {
      const boundary = this.findHighBridgeBoundary(tile);
      if (boundary) headTiles.add(boundary.tile);
    }
    return headTiles;
  }

  findBridgeSpecsForHeadTiles(tiles: Iterable<BridgeTile>): BridgeSpec[] {
    const bridgeSpecs = new Map<string, BridgeSpec>();
    for (const tile of tiles) {
      const bridgeSpec = this.findClosestBridgeSpec(tile);
      if (bridgeSpec) bridgeSpecs.set(bridgeSpec.start.id + ':' + bridgeSpec.end.id, bridgeSpec);
    }
    return [...bridgeSpecs.values()];
  }

  findAllBridgeTiles(spec: BridgeSpec): BridgeTile[] {
    const tiles: BridgeTile[] = [];
    const direction = spec.start.rx !== spec.end.rx ? TileCollectionModule.TileDirection.BottomLeft : TileCollectionModule.TileDirection.BottomRight;
    for (const tile of this.findNonBuildablePieceTiles(spec)) {
      tiles.push(...this.getAllocatedBridgeStrip(tile, direction));
    }
    return tiles;
  }

  getBridgeSize(spec: BridgeSpec): { height: number; width: number } {
    const isXBridge = spec.start.rx !== spec.end.rx;
    return {
      width: isXBridge ? spec.end.rx - spec.start.rx + 1 : 3,
      height: isXBridge ? 3 : spec.end.ry - spec.start.ry + 1,
    };
  }

  findBridgePieces(spec: BridgeSpec): BridgeRepairPiece[] {
    const tileFinder = this.createBridgePieceTileFinder(spec, (tile) => !!this.getPieceAtTile(tile));
    const pieces: BridgeRepairPiece[] = [];
    let tile: BridgeTile | undefined;
    while ((tile = tileFinder.getNextTile())) pieces.push(this.getPieceAtTile(tile)! as BridgeRepairPiece);
    return pieces;
  }

  findDestroyedPieceTiles(spec: BridgeSpec): BridgeTile[] {
    const tileFinder = this.createBridgePieceTileFinder(
      spec,
      (tile) => !(this.getPieceAtTile(tile) || (this.tileSets.isHighBridgeMiddleTile(tile.tileNum) && tile.z === spec.start.z)),
    );
    const tiles: BridgeTile[] = [];
    let tile: BridgeTile | undefined;
    while ((tile = tileFinder.getNextTile())) tiles.push(tile);
    return tiles;
  }

  findNonBuildablePieceTiles(spec: BridgeSpec): BridgeTile[] {
    const tileFinder = this.createBridgePieceTileFinder(
      spec,
      (tile) => !(this.tileSets.isHighBridgeMiddleTile(tile.tileNum) && tile.z === spec.start.z),
    );
    const tiles: BridgeTile[] = [];
    let tile: BridgeTile | undefined;
    while ((tile = tileFinder.getNextTile())) tiles.push(tile);
    return tiles;
  }

  createBridgePieceTileFinder(
    spec: BridgeSpec,
    predicate: (tile: BridgeTile) => boolean,
  ): { getNextTile(): BridgeTile | undefined } {
    const isXBridge = spec.start.rx !== spec.end.rx;
    return new DirectionalTileFinder(
      this.tiles,
      this.mapBounds,
      spec.start,
      1,
      (isXBridge ? spec.end.rx - spec.start.rx : spec.end.ry - spec.start.ry) - 1,
      Number(isXBridge),
      Number(!isXBridge),
      predicate,
      false,
    );
  }

  dispose(): void {
    this.pieces.forEach((piece) => {
      piece.prev = undefined;
      piece.next = undefined;
    });
    this.tileOccupation.onChange.unsubscribe(this.handleTileOccupationUpdate);
  }
}
