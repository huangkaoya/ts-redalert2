import * as PlaceBuildingActionModule from '../PlaceBuildingAction';

type PlaceBuildingActionInstance = { game: unknown };
type PlaceBuildingActionConstructor = new (game: unknown) => PlaceBuildingActionInstance;
const PlaceBuildingAction = PlaceBuildingActionModule.PlaceBuildingAction as PlaceBuildingActionConstructor;

let __export_PlaceBuildingActionFactory: typeof r;
class r<Game = unknown> {
  game: Game;
  constructor(game: Game) { this.game = game; }
  create(): PlaceBuildingActionInstance { return new PlaceBuildingAction(this.game); }
}
__export_PlaceBuildingActionFactory = r;
export { __export_PlaceBuildingActionFactory as PlaceBuildingActionFactory };
