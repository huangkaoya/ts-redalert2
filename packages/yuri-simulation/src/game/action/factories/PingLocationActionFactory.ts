import * as PingLocationActionModule from '../PingLocationAction';

type PingLocationActionInstance = { game: unknown };
type PingLocationActionConstructor = new (game: unknown) => PingLocationActionInstance;
const PingLocationAction = PingLocationActionModule.PingLocationAction as PingLocationActionConstructor;

let __export_PingLocationActionFactory: typeof r;
class r<Game = unknown> {
  game: Game;

  constructor(game: Game) {
    this.game = game;
  }
  create(): PingLocationActionInstance {
    return new PingLocationAction(this.game);
  }
}
__export_PingLocationActionFactory = r;
export { __export_PingLocationActionFactory as PingLocationActionFactory };
