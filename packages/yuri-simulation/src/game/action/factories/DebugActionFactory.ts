import * as DebugActionModule from '../DebugAction';

type DebugActionInstance = { game: unknown };
type DebugActionConstructor = new (game: unknown) => DebugActionInstance;
const DebugAction = DebugActionModule.DebugAction as DebugActionConstructor;

let __export_DebugActionFactory: typeof r;
class r<Game = unknown> {
  game: Game;
  constructor(game: Game) { this.game = game; }
  create(): DebugActionInstance { return new DebugAction(this.game); }
}
__export_DebugActionFactory = r;
export { __export_DebugActionFactory as DebugActionFactory };
