export interface BotContextLike<Game, Player, Logger> {
  game: Game;
  player: Player;
  logger: Logger;
}

let __export_BotContext: typeof i;
class i<Game, Player, Logger> implements BotContextLike<Game, Player, Logger> {
  game: Game;
  player: Player;
  logger: Logger;

  constructor(game: Game, player: Player, logger: Logger) {
    ((this.game = game), (this.player = player), (this.logger = logger));
  }
}
__export_BotContext = i;
export { __export_BotContext as BotContext };
