import * as DropPlayerActionModule from '../DropPlayerAction';

type DropPlayerActionInstance = { game: unknown; localPlayerName: string | undefined };
type DropPlayerActionConstructor = new (game: unknown, localPlayerName: string | undefined) => DropPlayerActionInstance;
const DropPlayerAction = DropPlayerActionModule.DropPlayerAction as DropPlayerActionConstructor;

let __export_DropPlayerActionFactory: typeof r;
class r<Game = unknown> {
  game: Game;
  localPlayerName: string | undefined;
  constructor(game: Game, localPlayerName: string | undefined) { ((this.game = game), (this.localPlayerName = localPlayerName)); }
  create(): DropPlayerActionInstance { return new DropPlayerAction(this.game, this.localPlayerName); }
}
__export_DropPlayerActionFactory = r;
export { __export_DropPlayerActionFactory as DropPlayerActionFactory };
