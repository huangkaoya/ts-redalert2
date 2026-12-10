import * as ToggleAllianceActionModule from '../ToggleAllianceAction';
type ToggleAllianceActionInstance = { game: unknown };
type ToggleAllianceActionConstructor = new (game: unknown) => ToggleAllianceActionInstance;
const ToggleAllianceAction = ToggleAllianceActionModule.ToggleAllianceAction as ToggleAllianceActionConstructor;
let __export_ToggleAllianceActionFactory: typeof r;
class r<Game = unknown> {
  game: Game;
  constructor(game: Game) { this.game = game; }
  create(): ToggleAllianceActionInstance { return new ToggleAllianceAction(this.game); }
}
__export_ToggleAllianceActionFactory = r;
export { __export_ToggleAllianceActionFactory as ToggleAllianceActionFactory };
