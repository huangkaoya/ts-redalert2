import { TriggerCondition, type TriggerConditionRef, type TriggerEventRef, type TriggerPlayerRef } from '../TriggerCondition';

type BuildingPlayer = TriggerPlayerRef & { buildings: Iterable<{ rules: { index: number } }> };

let __export_BuildingExistsCondition: typeof r;
class r extends TriggerCondition<TriggerEventRef, TriggerConditionRef, BuildingPlayer> {
  negate: boolean;
  objectIndex: number;

  constructor(event: TriggerEventRef, trigger: TriggerConditionRef, negate = !1) {
    (super(event, trigger), (this.negate = negate), (this.objectIndex = Number(event.params[1])));
  }
  check(): boolean {
    if (!this.player) return this.negate;
    for (const building of this.player.buildings) if (building.rules.index === this.objectIndex) return !this.negate;
    return this.negate;
  }
}
__export_BuildingExistsCondition = r;
export { __export_BuildingExistsCondition as BuildingExistsCondition };
