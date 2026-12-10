import { EventType } from '../../event/EventType';
import { TriggerCondition, type TriggerConditionRef, type TriggerEventRef } from '../TriggerCondition';
import type { EnterTileEvent, EntryRuntimeEvent } from './EntryConditionTypes';
import { matchesScenarioHouseId } from '../ScenarioHouse';

type EntryTarget = object;

/** Event 59: same as EnteredBy, but aircraft overflights also count. */
export class EnteredOrOverflownByCondition extends TriggerCondition<
  TriggerEventRef,
  TriggerConditionRef,
  never,
  EntryTarget
> {
  houseId: number;

  constructor(event: TriggerEventRef, trigger: TriggerConditionRef) {
    super(event, trigger);
    this.houseId = Number(event.params[1]);
  }

  check(_game: unknown, events: ReadonlyArray<EntryRuntimeEvent<EntryTarget>>): EntryTarget[] {
    return events
      .filter((event) => {
        if (event.type !== EventType.EnterObject && event.type !== EventType.EnterTile) return false;
        const entry = event as EnterTileEvent<EntryTarget>;
        return this.targets.includes(entry.target) && matchesScenarioHouseId(entry.source.owner, this.houseId);
      })
      .map((event) => (event as EnterTileEvent<EntryTarget>).target);
  }
}
