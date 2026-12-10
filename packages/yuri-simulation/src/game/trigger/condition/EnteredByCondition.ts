import { EventType } from '../../event/EventType';
import { ZoneType } from '../../gameobject/unit/ZoneType';
import { TriggerCondition, type TriggerConditionRef, type TriggerEventRef } from '../TriggerCondition';
import type { EnterTileEvent, EntryRuntimeEvent } from './EntryConditionTypes';
import { matchesScenarioHouseId } from '../ScenarioHouse';

type EntryTarget = object;

let __export_EnteredByCondition: typeof a;
class a extends TriggerCondition<TriggerEventRef, TriggerConditionRef, never, EntryTarget> {
  houseId: number;

  constructor(event: TriggerEventRef, trigger: TriggerConditionRef) {
    (super(event, trigger), (this.houseId = Number(event.params[1])));
  }
  check(_game: unknown, events: ReadonlyArray<EntryRuntimeEvent<EntryTarget>>): EntryTarget[] {
    return events
      .filter((event) => {
        if (event.type !== EventType.EnterObject && event.type !== EventType.EnterTile) return !1;
        const entry = event as EnterTileEvent<EntryTarget>;
        return this.targets.includes(entry.target) &&
          (entry.type !== EventType.EnterTile || entry.source.zone !== ZoneType.Air) &&
          matchesScenarioHouseId(entry.source.owner, this.houseId);
      })
      .map((event) => (event as EnterTileEvent<EntryTarget>).target);
  }
}
__export_EnteredByCondition = a;
export { __export_EnteredByCondition as EnteredByCondition };
