import { TriggerExecutor, type TriggerActionWithParams, type TriggerRef } from '../TriggerExecutor';
import type { WaypointShroudRuntime } from './WaypointShroudExecutorTypes';

let __export_UnrevealAroundWaypointExecutor: typeof r;
class r extends TriggerExecutor<TriggerActionWithParams, TriggerRef> {
  execute<Tile, Combatant>(game: WaypointShroudRuntime<Tile, Combatant>): void {
    const waypoint = Number(this.action.params[1]);
    const tile = game.map.getTileAtWaypoint(waypoint);
    if (tile)
      for (const combatant of game.localPlayer ? [game.localPlayer] : game.getCombatants())
        game.mapShroudTrait.getPlayerShroud(combatant)?.unrevealAround(tile, game.rules.general.revealTriggerRadius);
    else console.warn(`No valid location found for waypoint ${waypoint}. ` + `Skipping action ${this.getDebugName()}.`);
  }
}
__export_UnrevealAroundWaypointExecutor = r;
export { __export_UnrevealAroundWaypointExecutor as UnrevealAroundWaypointExecutor };
