import { EventType } from '../../event/EventType';
import { ZoneType } from '../../gameobject/unit/ZoneType';
import type { MapTilePosition } from '../../map/TileTypes';
import { TriggerCondition, type TriggerConditionRef, type TriggerEventRef, type TriggerPlayerRef } from '../TriggerCondition';
import type { EnterTileEvent, EntryRuntimeEvent } from './EntryConditionTypes';
import { matchesScenarioHouseId } from '../ScenarioHouse';

type LineTile = Pick<MapTilePosition, 'rx'>;

let __export_CrossVertLineCondition: typeof a;
class a extends TriggerCondition<TriggerEventRef, TriggerConditionRef, TriggerPlayerRef, LineTile> {
  houseId: number;
  constructor(event: TriggerEventRef, trigger: TriggerConditionRef) { (super(event, trigger), (this.houseId = Number(event.params[1]))); }
  check(_game: unknown, events: ReadonlyArray<EntryRuntimeEvent<LineTile>>): LineTile[] {
    return events
      .filter((event): event is EnterTileEvent<LineTile> => {
        if (event.type !== EventType.EnterTile) return false;
        const enter = event as EnterTileEvent<LineTile>;
        return enter.source.zone !== ZoneType.Air && this.targets.some((target) => target.rx === enter.target.rx) && matchesScenarioHouseId(enter.source.owner, this.houseId);
      })
      .map((event) => event.target);
  }
}
__export_CrossVertLineCondition = a;
export { __export_CrossVertLineCondition as CrossVertLineCondition };
