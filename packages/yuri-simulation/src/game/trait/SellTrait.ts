import { ObjectType } from '../../engine/type/ObjectType';
import type { CreditPlayer } from '../EconomyTypes';
import { EventType } from '../event/EventType';
import { ObjectSellEvent } from '../event/ObjectSellEvent';
import { NotifySell } from '../gameobject/trait/interface/NotifySell';
import { BuildStatus } from '../gameobject/BuildStatus';
import type { GameBuildingObject } from '../GameContracts';

export interface SellPlayer extends CreditPlayer {
  isAi: boolean;
  nativeHouseDifficulty?: unknown;
  production?: { getObjectCost(rules: SellPurchaseRules): number };
  buildings?: Iterable<{
    rules: {
      factoryPlant?: boolean;
      infantryCostBonus?: number;
      unitsCostBonus?: number;
      aircraftCostBonus?: number;
      buildingsCostBonus?: number;
      defencesCostBonus?: number;
    };
  }>;
}
export interface SellPurchaseRules {
  cost: number;
  type?: ObjectType;
  isBaseDefense?: boolean;
}
export interface SellObject {
  owner: SellPlayer;
  rules: SellPurchaseRules & { unsellable: boolean; wall: boolean; soylent: number };
  purchaseValue: number;
  traits: { filter<T>(notification: unknown): T[] };
  isBuilding(): boolean;
  dispose(): void;
}
export interface SellGame {
  rules: { hasObject(name: string, type: ObjectType): boolean | undefined };
  getConstructionWorker(player: SellPlayer): {
    unplace(object: SellObject, callback: () => void, beforeUnspawn?: () => void): void;
    undeploy(building: GameBuildingObject): void;
  };
  unspawnObject(object: SellObject): void;
  events: { dispatch(event: { type: PropertyKey; target?: SellObject }): void };
}
export interface SellRules {
  refundPercent: number;
}
type SellListener = { [notification: symbol]: (object: SellObject, game: SellGame) => void };

let __export_SellTrait: typeof s;
class s {
  game: SellGame | undefined;
  generalRules: SellRules;

  constructor(e: SellGame, t: SellRules) {
    ((this.game = e), (this.generalRules = t));
  }
  sell(object: SellObject, scripted = false): void {
    if (object.isBuilding() && object.rules.unsellable) return;
    this.beginSale(object, scripted);
  }
  /** The computer's Sell_Back(1) bypasses the sell cursor's Unsellable gate. */
  sellBack(building: GameBuildingObject): void {
    if (!building.isSpawned || building.isDestroyed || building.healthTrait.health <= 0 ||
      building.buildStatus === BuildStatus.BuildDown || building.c4ChargeTrait?.hasCharge() ||
      !building.art.art?.getString('Buildup')) return;

    const { undeploysInto, constructionYard } = building.rules;
    // The automatic sale has no movement destination. Non-yard buildings
    // still pack into their unit; construction yards follow the sale branch.
    if (undeploysInto && !constructionYard && this.game!.rules.hasObject(undeploysInto, ObjectType.Vehicle)) {
      this.game!.getConstructionWorker(building.owner).undeploy(building);
      return;
    }
    this.beginSale(building, true);
  }
  private beginSale(object: SellObject, allowZeroRefund: boolean): void {
    const refund = this.computeRefundValue(object);
    // Trigger action 60 starts Sell_Back(1) before any refund is calculated.
    if (!refund && !allowZeroRefund) return;
    const game = this.game!;
    const payment = object.rules.wall ? 0 : refund;
    for (const listener of object.traits.filter<SellListener>(NotifySell)) {
      listener[NotifySell.onSell](object, game);
    }
    if (object.isBuilding()) {
      game.getConstructionWorker(object.owner).unplace(
        object,
        () => this.afterObjectUnspawned(object, payment),
        () => game.events.dispatch({ type: EventType.BuildingSaleCompleting, target: object }),
      );
    } else {
      game.unspawnObject(object);
      this.afterObjectUnspawned(object, payment);
    }
  }
  afterObjectUnspawned(e: SellObject, t: number): void {
    ((e.owner.credits += t), this.game!.events.dispatch(new ObjectSellEvent(e)), e.dispose());
  }
  computeRefundValue(e: SellObject): number {
    let t = 0;
    return (
      0 < e.rules.soylent
        ? (t = e.rules.soylent)
        : e.rules.cost &&
          ((t = e.purchaseValue), e.owner.isAi || (t = Math.floor(t * this.generalRules.refundPercent))),
      t
    );
  }
  computePurchaseValue(e: SellPurchaseRules, player: SellPlayer): number {
    if (player.nativeHouseDifficulty && player.production) return player.production.getObjectCost(e);
    let cost = e.cost;
    if (!player.buildings) return cost;
    let infantryBonus = 1;
    let unitsBonus = 1;
    let aircraftBonus = 1;
    let buildingsBonus = 1;
    let defencesBonus = 1;
    for (const building of player.buildings) {
      if (!building.rules.factoryPlant) continue;
      infantryBonus *= building.rules.infantryCostBonus ?? 1;
      unitsBonus *= building.rules.unitsCostBonus ?? 1;
      aircraftBonus *= building.rules.aircraftCostBonus ?? 1;
      buildingsBonus *= building.rules.buildingsCostBonus ?? 1;
      defencesBonus *= building.rules.defencesCostBonus ?? 1;
    }
    switch (e.type) {
      case ObjectType.Infantry:
        cost = Math.floor(cost * infantryBonus);
        break;
      case ObjectType.Vehicle:
        cost = Math.floor(cost * unitsBonus);
        break;
      case ObjectType.Aircraft:
        cost = Math.floor(cost * aircraftBonus);
        break;
      case ObjectType.Building:
        cost = Math.floor(cost * (e.isBaseDefense ? defencesBonus : buildingsBonus));
        break;
      default:
        break;
    }
    return cost;
  }
  dispose(): void {
    this.game = void 0;
  }
}
__export_SellTrait = s;
export { __export_SellTrait as SellTrait };
