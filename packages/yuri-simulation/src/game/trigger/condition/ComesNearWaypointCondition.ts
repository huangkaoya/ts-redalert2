import { EventType } from '../../event/EventType';
import * as RangeHelperModule from '../../gameobject/unit/RangeHelper';
import type { MapTilePosition } from '../../map/TileTypes';
import { TriggerCondition, type TriggerConditionRef, type TriggerEventRef, type TriggerPlayerRef, type TriggerPlayersRuntime } from '../TriggerCondition';
import type { EnterTileEvent, EntryRuntimeEvent } from './EntryConditionTypes';

type WaypointTile = MapTilePosition;
type WaypointPlayer = TriggerPlayerRef;
type WaypointInitGame = TriggerPlayersRuntime<WaypointPlayer> & { map: { getTileAtWaypoint(waypoint: number): WaypointTile | undefined } };
type WaypointRuntimeGame = { map: { tileOccupation: unknown } };
type WaypointEntryEvent = EnterTileEvent<WaypointTile> & { source: { owner: WaypointPlayer; zone: number } };
type RangeHelperInstance = { tileDistance(first: WaypointTile, second: WaypointTile): number };
type RangeHelperConstructor = new (tileOccupation: unknown) => RangeHelperInstance;
const RangeHelper = RangeHelperModule.RangeHelper as RangeHelperConstructor;

let __export_ComesNearWaypointCondition: typeof a;
class a extends TriggerCondition<TriggerEventRef, TriggerConditionRef, WaypointPlayer> {
  waypointTile: WaypointTile | undefined;

  constructor(event: TriggerEventRef, trigger: TriggerConditionRef) {
    super(event, trigger);
  }
  init(game: WaypointInitGame): void {
    super.init(game);
    const waypoint = Number(this.event.params[1]);
    ((this.waypointTile = game.map.getTileAtWaypoint(waypoint)),
      this.waypointTile || console.warn(`No valid location found for waypoint ${waypoint}. ` + `Skipping event ${this.getDebugName()}.`));
  }
  check(game: WaypointRuntimeGame, events: ReadonlyArray<EntryRuntimeEvent<WaypointTile>>): boolean {
    if (!this.waypointTile || !this.player) return !1;
    for (const event of events)
      if (event.type === EventType.EnterTile && (event as WaypointEntryEvent).source.owner === this.player) {
        const rangeHelper = new RangeHelper(game.map.tileOccupation);
        if (rangeHelper.tileDistance((event as WaypointEntryEvent).target, this.waypointTile) < 2) return !0;
      }
    return !1;
  }
}
__export_ComesNearWaypointCondition = a;
export { __export_ComesNearWaypointCondition as ComesNearWaypointCondition };
