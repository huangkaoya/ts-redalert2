import * as ResignGameActionModule from '../ResignGameAction';

type ResignGameActionInstance = { game: unknown; localPlayerName: string | undefined };
type ResignGameActionConstructor = new (game: unknown, localPlayerName: string | undefined) => ResignGameActionInstance;
const ResignGameAction = ResignGameActionModule.ResignGameAction as ResignGameActionConstructor;

let __export_ResignGameActionFactory: typeof r;
class r<Game = unknown> {
  game: Game;
  localPlayerName: string | undefined;
  constructor(game: Game, localPlayerName: string | undefined) { ((this.game = game), (this.localPlayerName = localPlayerName)); }
  create(): ResignGameActionInstance { return new ResignGameAction(this.game, this.localPlayerName); }
}
__export_ResignGameActionFactory = r;
export { __export_ResignGameActionFactory as ResignGameActionFactory };
