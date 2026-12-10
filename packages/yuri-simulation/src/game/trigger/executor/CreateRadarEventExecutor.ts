import { isRadarEventType, type RadarEventType } from '../../rules/general/RadarRules';
import * as RadarTraitModule from '../../trait/RadarTrait';
import { TriggerExecutor, type TriggerActionWithParams, type TriggerRef } from '../TriggerExecutor';

const RadarTrait = RadarTraitModule.RadarTrait as object;

type RadarEventRuntime<Tile, Combatant> = {
  map: { getTileAtWaypoint(waypoint: string | number): Tile | undefined };
  rules: { general: { radar: { readonly usesYuriEvents: boolean } } };
  getCombatants(): Iterable<Combatant>;
  traits: { get(trait: object): { addEventForPlayer(type: RadarEventType, player: Combatant, tile: Tile, game: RadarEventRuntime<Tile, Combatant>): void } };
};

let __export_CreateRadarEventExecutor: typeof r;
class r extends TriggerExecutor<TriggerActionWithParams, TriggerRef> {
  execute<Tile, Combatant>(game: RadarEventRuntime<Tile, Combatant>): void {
    const typeParam = this.action.params[1];
    const typeIndex = typeParam === undefined || String(typeParam).trim() === '' ? NaN : Number(typeParam);
    // Yuri's Action 55 forwards the map value directly to CreateRadarEvent.
    const radarEventType = game.rules.general.radar.usesYuriEvents ? typeIndex : typeIndex - 1;
    if (isRadarEventType(radarEventType)) {
      const waypoint = this.action.params[6];
      const tile = game.map.getTileAtWaypoint(waypoint);
      if (tile) for (const combatant of game.getCombatants()) game.traits.get(RadarTrait).addEventForPlayer(radarEventType, combatant, tile, game);
      else console.warn(`No valid location found for waypoint ${waypoint}. ` + `Skipping action ${this.getDebugName()}.`);
    } else console.warn(`Unknown radar event type "${typeParam}". Skipping action ${this.getDebugName()}.`);
  }
}
__export_CreateRadarEventExecutor = r;
export { __export_CreateRadarEventExecutor as CreateRadarEventExecutor };
