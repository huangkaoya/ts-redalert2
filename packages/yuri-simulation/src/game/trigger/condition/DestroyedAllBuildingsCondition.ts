import { ObjectType } from '../../../engine/type/ObjectType';
import {
  TriggerCondition,
  type TriggerConditionRef,
  type TriggerEventRef,
  type TriggerPlayersRuntime,
} from '../TriggerCondition';
import {
  getPreviousOwnerFromRuntimeEvent,
  type DestroyedOwnedObject,
  type DestroyedOwner,
  type TriggerRuntimeEvent,
} from './DestroyedConditionTypes';
import { matchesScenarioHouseId } from '../ScenarioHouse';

interface TrackedBuildingRules {
  usesYuriRules?: boolean;
  hasObject(name: string, type: ObjectType.Vehicle): boolean | undefined;
  getObject(name: string, type: ObjectType.Vehicle): { name: string; resourceGatherer?: boolean };
}

type DestroyedBuildingsRuntime = TriggerPlayersRuntime<DestroyedOwner> & { rules?: TrackedBuildingRules };

let __export_DestroyedAllBuildingsCondition: typeof s;
class s extends TriggerCondition<TriggerEventRef, TriggerConditionRef, DestroyedOwner> {
  houseId: number;
  targetPlayer: DestroyedOwner | undefined;
  private rules: TrackedBuildingRules | undefined;

  constructor(event: TriggerEventRef, trigger: TriggerConditionRef) {
    (super(event, trigger), (this.houseId = Number(event.params[1])));
  }
  init(game: DestroyedBuildingsRuntime): void {
    super.init(game);
    this.targetPlayer = game.getAllPlayers().find((player) => matchesScenarioHouseId(player, this.houseId));
    this.rules = game.rules;
  }
  check(_game: unknown, events: ReadonlyArray<TriggerRuntimeEvent> = []): boolean {
    const owner = this.targetPlayer ?? events
      .map(getPreviousOwnerFromRuntimeEvent)
      .find((candidate) => matchesScenarioHouseId(candidate, this.houseId));
    if (!owner) return !1;
    return !owner.getOwnedObjectsByType(ObjectType.Building, !0)
      .some((object) => this.isTrackedBuilding(object));
  }

  private isTrackedBuilding(object: DestroyedOwnedObject): boolean {
    const { constructionYard, dontScore, insignificant, undeploysInto } = object.rules;
    const yuri = this.rules?.usesYuriRules === true;
    if (object.isDestroyed || insignificant || (yuri && dontScore)) return false;
    if (!undeploysInto || !this.rules?.hasObject(undeploysInto, ObjectType.Vehicle)) return true;

    // HouseClass::Add_Tracking counts these buildings among its vehicles.
    // RA2 1.006: 0x4EA9B7/0x4527E0. Yuri 1.001: 0x4FF761/0x465D40.
    if (!yuri) return constructionYard === true;
    const foundation = object.getFoundation?.();
    return !(foundation?.width === 1 && foundation.height === 1) &&
      this.rules.getObject(undeploysInto, ObjectType.Vehicle).resourceGatherer !== true;
  }
}
__export_DestroyedAllBuildingsCondition = s;
export { __export_DestroyedAllBuildingsCondition as DestroyedAllBuildingsCondition };
