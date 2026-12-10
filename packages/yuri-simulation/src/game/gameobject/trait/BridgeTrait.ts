import { InfDeathType } from '../infantry/InfDeathType';
import { StanceType } from '../infantry/StanceType';
import { getZoneType } from '../unit/ZoneType';
import { getLandType } from '../../type/LandType';
import type {
  BridgeManager,
  BridgeObject,
  BridgeSpec,
  BridgeTile,
  BridgeUnit,
} from '../../map/BridgeTypes';
import { NotifyDamage } from './interface/NotifyDamage';
import { NotifyDestroy } from './interface/NotifyDestroy';
import { NotifyTick } from './interface/NotifyTick';

export interface BridgeGame {
  bridges: BridgeManager;
  map: {
    tileOccupation: { calculateTilesForGameObject(tile: BridgeTile, object: BridgeObject): BridgeTile[] };
    getGroundObjectsOnTile(tile: BridgeTile): BridgeUnit[];
  };
  rules: { getLandRules(landType: ReturnType<typeof getLandType>): { getSpeedModifier(speedType: unknown): number } };
  destroyObject(object: BridgeUnit, attackerInfo: unknown, force?: boolean): void;
}

let __export_BridgeTrait: typeof u;
class u {
  bridges: BridgeManager;
  needsImageUpdate: boolean;
  dominoHandled: boolean;

  constructor(bridges: BridgeManager) {
    ((this.bridges = bridges), (this.needsImageUpdate = !1), (this.dominoHandled = !1));
  }
  [NotifyDamage.onDamage](): void {
    this.needsImageUpdate = !0;
  }
  [NotifyTick.onTick](object: BridgeObject): void {
    this.needsImageUpdate &&
      ((this.needsImageUpdate = !1), this.bridges.handlePieceHealthChange(this.bridges.getPieceAtTile(object.tile)));
  }
  [NotifyDestroy.onDestroy](object: BridgeObject, game: BridgeGame, attackerInfo: unknown): void {
    var piece = this.bridges.getPieceAtTile(object.tile);
    this.dominoHandled ||
      this.bridges
        .findDominoPieces(piece)
        .filter((piece) => !piece.obj.isDestroyed)
        .forEach((piece) => {
          ((piece.obj.traits.get(u).dominoHandled = !0), game.destroyObject(piece.obj, attackerInfo));
        });
    let tiles = game.map.tileOccupation.calculateTilesForGameObject(object.tile, object);
    tiles.forEach((tile) => {
      let landType = getLandType(tile.terrainType),
        landRules = game.rules.getLandRules(landType);
      game.map.getGroundObjectsOnTile(tile).forEach((gameObject) => {
        if (
          gameObject.isUnit() &&
          (gameObject.onBridge || gameObject.moveTrait.reservedPathNodes.some((pathNode) => pathNode.onBridge === object)) &&
          !gameObject.isDestroyed
        )
          if (
            (object.isLowBridge() && 0 < landRules.getSpeedModifier(gameObject.rules.speedType)) ||
            (gameObject.isInfantry() && gameObject.stance === StanceType.Paradrop)
          ) {
            gameObject.onBridge && ((gameObject.onBridge = !1), (gameObject.zone = getZoneType(landType)));
            for (var pathNode of gameObject.moveTrait.reservedPathNodes)
              pathNode.onBridge === object && (pathNode.onBridge = void 0);
            gameObject.moveTrait.currentWaypoint?.onBridge === object &&
              (gameObject.moveTrait.currentWaypoint.onBridge = void 0);
          } else (gameObject.isInfantry() && (gameObject.infDeathType = InfDeathType.None), game.destroyObject(gameObject, attackerInfo, !0));
      });
    });
  }
}
__export_BridgeTrait = u;
export { __export_BridgeTrait as BridgeTrait };
