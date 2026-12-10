import * as SellObjectActionModule from '../SellObjectAction';

type SellObjectActionInstance = { game: unknown };
type SellObjectActionConstructor = new (game: unknown) => SellObjectActionInstance;
const SellObjectAction = SellObjectActionModule.SellObjectAction as SellObjectActionConstructor;

let __export_SellObjectActionFactory: typeof r;
class r<Game = unknown> {
  game: Game;
  constructor(game: Game) { this.game = game; }
  create(): SellObjectActionInstance { return new SellObjectAction(this.game); }
}
__export_SellObjectActionFactory = r;
export { __export_SellObjectActionFactory as SellObjectActionFactory };
