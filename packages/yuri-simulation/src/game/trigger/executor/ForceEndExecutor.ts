import { TriggerExecutor } from '../TriggerExecutor';
type EndableGame = { end(): void };
let __export_ForceEndExecutor: typeof r;
class r extends TriggerExecutor {
  execute(game: EndableGame): void {
    game.end();
  }
}
__export_ForceEndExecutor = r;
export { __export_ForceEndExecutor as ForceEndExecutor };
