import { EventType } from '../../event/EventType';
import { TriggerCondition, type TriggerConditionRef, type TriggerEventRef } from '../TriggerCondition';

type BridgeTile = object;
type BridgeSpec = object;
type BridgeOverlay = {
  isOverlay(): boolean;
  isBridge(): boolean;
  bridgeTrait?: { bridgeSpec: BridgeSpec };
  tile: BridgeTile;
};
type BridgeDestroyEvent = { type: EventType.ObjectDestroy; target: BridgeOverlay };
type BridgeRuntimeEvent = { type: EventType } | BridgeDestroyEvent;
type BridgeRuntimeGame = { map: { bridges: { findAllBridgeTiles(bridgeSpec: BridgeSpec): BridgeTile[] } } };

let __export_DestroyedBridgeCondition: typeof r;
class r extends TriggerCondition<TriggerEventRef, TriggerConditionRef, never, BridgeTile> {
  check(game: BridgeRuntimeGame, events: ReadonlyArray<BridgeRuntimeEvent>): BridgeTile[] {
    return events
      .filter((event): event is BridgeDestroyEvent => event.type === EventType.ObjectDestroy)
      .filter((event) => {
        const target = event.target;
        if (!target.isOverlay() || !target.isBridge()) return !1;
        const bridgeSpec = target.bridgeTrait?.bridgeSpec;
        if (!bridgeSpec) return !1;
        const tiles = game.map.bridges.findAllBridgeTiles(bridgeSpec);
        return tiles.find((tile) => this.targets.includes(tile));
      })
      .map((event) => event.target.tile);
  }
}
__export_DestroyedBridgeCondition = r;
export { __export_DestroyedBridgeCondition as DestroyedBridgeCondition };
