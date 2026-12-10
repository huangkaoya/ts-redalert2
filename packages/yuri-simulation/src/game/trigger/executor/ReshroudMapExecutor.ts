import { TriggerExecutor } from '../TriggerExecutor';
type ShroudGame<Combatant = unknown> = {
  getCombatants(): Iterable<Combatant>;
  mapShroudTrait: { resetShroud(combatant: Combatant, game: ShroudGame<Combatant>): void };
};
let __export_ReshroudMapExecutor: typeof r;
class r extends TriggerExecutor {
  execute(game: ShroudGame): void {
    for (var combatant of game.getCombatants()) game.mapShroudTrait.resetShroud(combatant, game);
  }
}
__export_ReshroudMapExecutor = r;
export { __export_ReshroudMapExecutor as ReshroudMapExecutor };
