import * as UpdateQueueActionModule from '../UpdateQueueAction';

type UpdateQueueActionInstance = { game: unknown };
type UpdateQueueActionConstructor = new (game: unknown) => UpdateQueueActionInstance;
const UpdateQueueAction = UpdateQueueActionModule.UpdateQueueAction as UpdateQueueActionConstructor;

let __export_UpdateQueueActionFactory: typeof r;
class r<Game = unknown> {
  game: Game;

  constructor(game: Game) {
    this.game = game;
  }
  create(): UpdateQueueActionInstance {
    return new UpdateQueueAction(this.game);
  }
}
__export_UpdateQueueActionFactory = r;
export { __export_UpdateQueueActionFactory as UpdateQueueActionFactory };
