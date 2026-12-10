import { TriggerExecutor } from '../TriggerExecutor';
type ShroudGame<Combatant = unknown> = {
  getCombatants(): Iterable<Combatant>;
  mapShroudTrait: { revealMap(combatant: Combatant, game: ShroudGame<Combatant>): void };
};
let __export_RevealMapExecutor: typeof r;
class r extends TriggerExecutor {
  execute(game: ShroudGame): void {
    for (var combatant of game.getCombatants()) game.mapShroudTrait.revealMap(combatant, game);
  }
}
__export_RevealMapExecutor = r;
export { __export_RevealMapExecutor as RevealMapExecutor };
