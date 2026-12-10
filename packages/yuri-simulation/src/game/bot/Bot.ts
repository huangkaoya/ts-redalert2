import type { BotContextLike } from './BotContext';

export interface BotLogger {
  setDebugLevel(enabled: boolean): void;
}
export interface BotPlayer<Actions = unknown, Production = unknown> {
  actions: Actions;
  production: Production;
}

const debugModeByBot = new WeakMap<object, boolean>();

let __export_Bot: typeof r;
class r<Game = unknown, Actions = unknown, Production = unknown, Logger extends BotLogger = BotLogger> {
  name: string;
  country: string;
  context: BotContextLike<Game, BotPlayer<Actions, Production>, Logger> | undefined;

  get game(): Game | undefined {
    return this.context?.game;
  }
  get player(): BotPlayer<Actions, Production> | undefined {
    return this.context?.player;
  }
  get gameApi(): Game | undefined {
    return this.context?.game;
  }
  get actionsApi(): Actions | undefined {
    return this.context?.player.actions;
  }
  get productionApi(): Production | undefined {
    return this.context?.player.production;
  }
  get logger(): Logger | undefined {
    return this.context?.logger;
  }
  constructor(e: string, t: string) {
    ((this.name = e), (this.country = t), debugModeByBot.set(this, !1));
  }
  setContext(e: BotContextLike<Game, BotPlayer<Actions, Production>, Logger>): void {
    ((this.context = e), this.context.logger.setDebugLevel(debugModeByBot.get(this)!));
  }
  setGameApi(_e: Game): void {}
  setActionsApi(_e: Actions): void {}
  setProductionApi(_e: Production): void {}
  setLogger(_e: Logger): void {}
  setDebugMode(e: boolean): this {
    return (debugModeByBot.set(this, e), this.context?.logger.setDebugLevel(e), this);
  }
  getDebugMode(): boolean {
    return debugModeByBot.get(this)!;
  }
  onGameInit(_e: Game): void {}
  onGameStart(_e: Game): void {}
  onGameTick(_e: Game): void {}
  onGameEvent(_e: unknown, _t: Game): void {}
}
__export_Bot = r;
export { __export_Bot as Bot };
