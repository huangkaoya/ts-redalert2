import { ObjectType } from '../../../engine/type/ObjectType';
import { BridgeOverlayTypes } from '../../map/BridgeOverlayTypes';
import type { MapTilePosition } from '../../map/TileTypes';
import { ScatterTask } from '../task/ScatterTask';
import type { ScatterTaskGame } from '../unit/ScatterPositionTypes';
import { DeathType } from '../common/DeathType';
import { ZoneType } from '../unit/ZoneType';
import type { BridgeManager, BridgeObject, BridgeSpec, BridgeTile } from '../../map/BridgeTypes';

export interface CabHutObject {
  tile: MapTilePosition | undefined;
}
export interface CabHutOverlay {
  overlayId: number;
  value: number;
  position: { tileElevation: number };
}
export interface CabHutUnit {
  tile: BridgeTile;
  rules: { speedType: unknown; tooBigToFitUnderBridge: boolean };
  unitOrderTrait: { hasTasks(): boolean; addTask(task: unknown): void };
  zone: ZoneType;
  onBridge: boolean;
  isDestroyed: boolean;
  isUnit(): boolean;
  isInfantry(): boolean;
}
export interface CabHutGame extends ScatterTaskGame {
  rules: { getOverlayName(overlayId: number): string };
  createObject(type: ObjectType.Overlay, name: string): CabHutOverlay;
  spawnObject(object: CabHutOverlay, tile: BridgeTile): void;
  map: ScatterTaskGame['map'] & {
    getGroundObjectsOnTile(tile: BridgeTile): CabHutUnit[];
    terrain: ScatterTaskGame['map']['terrain'] & {
      getPassableSpeed(tile: BridgeTile, speedType: unknown, infantry: boolean, onBridge: boolean): number;
    };
    getTileZone(tile: BridgeTile, onBridge: boolean): ZoneType;
  };
  destroyObject(object: BridgeObject | CabHutUnit, attackerInfo: unknown, force?: boolean): void;
}

let __export_CabHutTrait: typeof i;
class i {
  gameObject: CabHutObject | undefined;
  bridges: BridgeManager;
  checkedClosestBridge: boolean;
  closestBridge: BridgeSpec | undefined;
  constructor(gameObject: CabHutObject, bridges: BridgeManager) {
    ((this.gameObject = gameObject), (this.bridges = bridges), (this.checkedClosestBridge = !1));
  }
  canRepairBridge(): boolean {
    var spec = this.findClosestBridgeBounds();
    return spec
      ? this.bridges.canBeRepaired(spec)
      : (console.warn(`No bridge associated with hut at ${this.gameObject!.tile.rx}, ${this.gameObject!.tile.ry}.`), !1);
  }
  repairBridge(game: CabHutGame, owner: unknown): void {
    var spec = this.findClosestBridgeBounds();
    if (!spec) throw new Error('No bridge bounds found');
    var destroyedTiles = this.bridges.findDestroyedPieceTiles(spec),
      isXAxis = spec.start.rx !== spec.end.rx;
    let overlayId: number;
    overlayId = spec.isHigh
      ? BridgeOverlayTypes.calculateHighBridgeOverlayId(spec.type, isXAxis)
      : BridgeOverlayTypes.calculateLowBridgeOverlayId(spec.type, isXAxis);
    var tile,
      piece,
      overlayName = game.rules.getOverlayName(overlayId);
    for (tile of destroyedTiles) {
      let overlay = game.createObject(ObjectType.Overlay, overlayName);
      ((overlay.overlayId = overlayId),
        (overlay.value = 0),
        (overlay.position.tileElevation = spec.isHigh ? 4 : 0),
        game.spawnObject(overlay, tile),
        this.updateUnitsUnderBridgePiece(tile, spec, game, owner));
    }
    for (piece of this.bridges.findBridgePieces(spec)) piece.obj.bridgeTrait.bridgeSpec = spec;
  }
  updateUnitsUnderBridgePiece(tile: BridgeTile, spec: BridgeSpec, game: CabHutGame, owner: unknown): void {
    var unit;
    for (let pieceTile of this.bridges.getPieceTiles(this.bridges.getPieceAtTile(tile)))
      if (spec.isHigh) {
        let units = game.map
          .getGroundObjectsOnTile(pieceTile)
          .filter((candidate) => candidate.tile === pieceTile && candidate.isUnit() && !candidate.unitOrderTrait.hasTasks() && candidate.rules.tooBigToFitUnderBridge);
        units.forEach((candidate) => candidate.unitOrderTrait.addTask(new ScatterTask(game)));
      } else
        for (unit of game.map.getGroundObjectsOnTile(pieceTile))
          unit.isUnit() &&
            (game.map.terrain.getPassableSpeed(pieceTile, unit.rules.speedType, unit.isInfantry(), !0)
              ? ((unit.zone = ZoneType.Ground), (unit.onBridge = !0))
              : unit.isDestroyed || game.destroyObject(unit, { player: owner }));
  }
  demolishBridge(game: CabHutGame, attackerInfo: unknown): void {
    var pieces = this.getBridgePieces();
    if (pieces)
      for (var piece of pieces)
        (piece.obj.isLowBridge() && game.map.getTileZone(piece.obj.tile, !0) !== ZoneType.Water) ||
          piece.obj.isDestroyed ||
          ((piece.obj.deathType = DeathType.Demolish), game.destroyObject(piece.obj, attackerInfo, !0));
  }
  getBridgePieces() {
    var spec = this.findClosestBridgeBounds();
    if (spec) return this.bridges.findBridgePieces(spec);
  }
  findClosestBridgeBounds(): BridgeSpec | undefined {
    return (
      this.checkedClosestBridge ||
        ((this.checkedClosestBridge = !0), (this.closestBridge = this.bridges.findClosestBridgeSpec(this.gameObject!.tile))),
      this.closestBridge
    );
  }
  dispose(): void {
    this.gameObject = void 0;
  }
}
__export_CabHutTrait = i;
export { __export_CabHutTrait as CabHutTrait };
