import * as ObserveGameActionModule from '../ObserveGameAction';

type ObserveGameActionInstance = { game: unknown };
type ObserveGameActionConstructor = new (game: unknown) => ObserveGameActionInstance;
const ObserveGameAction = ObserveGameActionModule.ObserveGameAction as ObserveGameActionConstructor;

let __export_ObserveGameActionFactory: typeof r;
class r<Game = unknown> {
  game: Game;
  constructor(game: Game) { this.game = game; }
  create(): ObserveGameActionInstance { return new ObserveGameAction(this.game); }
}
__export_ObserveGameActionFactory = r;
export { __export_ObserveGameActionFactory as ObserveGameActionFactory };
