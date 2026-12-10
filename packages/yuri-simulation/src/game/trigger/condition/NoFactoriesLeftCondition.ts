import { TriggerCondition, type TriggerConditionRef, type TriggerEventRef, type TriggerPlayerRef } from '../TriggerCondition';
type FactoryPlayer = TriggerPlayerRef & { buildings: Iterable<{ factoryTrait?: unknown }> };
let __export_NoFactoriesLeftCondition: typeof r;
class r extends TriggerCondition<TriggerEventRef, TriggerConditionRef, FactoryPlayer> {
  check(): boolean {
    if (!this.player) return !1;
    for (var building of this.player.buildings) if (building.factoryTrait) return !1;
    return !0;
  }
}
__export_NoFactoriesLeftCondition = r;
export { __export_NoFactoriesLeftCondition as NoFactoriesLeftCondition };
