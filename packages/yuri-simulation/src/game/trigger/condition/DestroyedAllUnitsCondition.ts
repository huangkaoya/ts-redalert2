import { ObjectType } from '../../../engine/type/ObjectType';
import {
  TriggerCondition,
  type TriggerConditionRef,
  type TriggerEventRef,
  type TriggerPlayersRuntime,
} from '../TriggerCondition';
import {
  getPreviousOwnerFromRuntimeEvent,
  isScenarioTrackedObject,
  type DestroyedOwner,
  type TriggerRuntimeEvent,
} from './DestroyedConditionTypes';
import { matchesScenarioHouseId } from '../ScenarioHouse';

type DestroyedUnitsRuntime = TriggerPlayersRuntime<DestroyedOwner> & { rules?: { usesYuriRules?: boolean } };

let __export_DestroyedAllUnitsCondition: typeof a;
class a extends TriggerCondition<TriggerEventRef, TriggerConditionRef, DestroyedOwner> {
  houseId: number;
  targetPlayer: DestroyedOwner | undefined;
  private usesYuriRules = false;

  constructor(event: TriggerEventRef, trigger: TriggerConditionRef) {
    super(event, trigger);
    this.houseId = Number(event.params[1]);
  }
  init(game: DestroyedUnitsRuntime): void {
    super.init(game);
    this.targetPlayer = game.getAllPlayers().find((player) => matchesScenarioHouseId(player, this.houseId));
    this.usesYuriRules = game.rules?.usesYuriRules === true;
  }
  check(_game: unknown, events: ReadonlyArray<TriggerRuntimeEvent> = []): boolean {
    const owner = this.targetPlayer ?? events
      .map(getPreviousOwnerFromRuntimeEvent)
      .find((candidate) => matchesScenarioHouseId(candidate, this.houseId));
    if (!owner) return !1;
    return !this.hasUnitsLeft(owner);
  }
  hasUnitsLeft(owner: DestroyedOwner): boolean {
    // Yuri's TEvent 9 reads HouseClass' on-map vehicle and infantry counters
    // (gamemd 0x0071F12F). Passengers in limbo and aircraft are excluded.
    for (const type of [ObjectType.Vehicle, ObjectType.Infantry])
      if (owner.getOwnedObjectsByType(type, !this.usesYuriRules)
        .some((object) => !object.isDestroyed && isScenarioTrackedObject(object))) return !0;
    return !1;
  }
}
__export_DestroyedAllUnitsCondition = a;
export { __export_DestroyedAllUnitsCondition as DestroyedAllUnitsCondition };
