import * as SelectUnitsActionModule from '../SelectUnitsAction';

type SelectUnitsActionInstance = { game: unknown; orderActionContext: unknown };
type SelectUnitsActionConstructor = new (game: unknown, orderActionContext: unknown) => SelectUnitsActionInstance;
const SelectUnitsAction = SelectUnitsActionModule.SelectUnitsAction as SelectUnitsActionConstructor;

let __export_SelectUnitsActionFactory: typeof r;
class r<Game = unknown, Context = unknown> {
  game: Game;
  orderActionContext: Context;

  constructor(game: Game, orderActionContext: Context) {
    ((this.game = game), (this.orderActionContext = orderActionContext));
  }
  create(): SelectUnitsActionInstance {
    return new SelectUnitsAction(this.game, this.orderActionContext);
  }
}
__export_SelectUnitsActionFactory = r;
export { __export_SelectUnitsActionFactory as SelectUnitsActionFactory };
