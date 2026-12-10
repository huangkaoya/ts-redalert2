import * as ToggleRepairActionModule from '../ToggleRepairAction';

type ToggleRepairActionInstance = { game: unknown };
type ToggleRepairActionConstructor = new (game: unknown) => ToggleRepairActionInstance;
const ToggleRepairAction = ToggleRepairActionModule.ToggleRepairAction as ToggleRepairActionConstructor;

let __export_ToggleRepairActionFactory: typeof r;
class r<Game = unknown> {
  game: Game;

  constructor(game: Game) {
    this.game = game;
  }
  create(): ToggleRepairActionInstance {
    return new ToggleRepairAction(this.game);
  }
}
__export_ToggleRepairActionFactory = r;
export { __export_ToggleRepairActionFactory as ToggleRepairActionFactory };
