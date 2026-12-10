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

let __export_DestroyedAllUnitsLandCondition: typeof a;
class a extends TriggerCondition<TriggerEventRef, TriggerConditionRef, DestroyedOwner> {
  houseId: number;
  targetPlayer: DestroyedOwner | undefined;

  constructor(event: TriggerEventRef, trigger: TriggerConditionRef) {
    (super(event, trigger), (this.houseId = Number(event.params[1])));
  }
  init(game: TriggerPlayersRuntime<DestroyedOwner>): void {
    (super.init(game),
      (this.targetPlayer = game.getAllPlayers().find((player) => matchesScenarioHouseId(player, this.houseId))));
  }
  check(_game: unknown, events: ReadonlyArray<TriggerRuntimeEvent> = []): boolean {
    const owner = this.targetPlayer ?? events
      .map(getPreviousOwnerFromRuntimeEvent)
      .find((candidate) => matchesScenarioHouseId(candidate, this.houseId));
    if (!owner) return !1;
    return !this.hasLandUnitsLeft(owner);
  }
  hasLandUnitsLeft(owner: DestroyedOwner): boolean {
    for (const type of [ObjectType.Vehicle, ObjectType.Infantry])
      if (owner.getOwnedObjectsByType(type, !0)
        .some((object) => !object.isDestroyed && !object.rules.naval && isScenarioTrackedObject(object))) return !0;
    return !1;
  }
}
__export_DestroyedAllUnitsLandCondition = a;
export { __export_DestroyedAllUnitsLandCondition as DestroyedAllUnitsLandCondition };
