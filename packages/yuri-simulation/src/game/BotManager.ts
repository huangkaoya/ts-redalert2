import { CompositeDisposable } from '../util/disposable/CompositeDisposable';
import { AppLogger } from '../util/Logger';
import {
  botLibraryIdForDifficulty,
  emptyWatchdogBotMix,
  runtimePerformanceMonitor,
  watchdogBotDifficultyOf,
  type WatchdogBotTickCost,
} from '../util/RuntimePerformanceMonitor';
import { ActionQueue } from './action/ActionQueue';
import { ActionsApi, type ActionsApiAction, type ActionsApiActionFactory, type ActionsApiGame, type ActionsApiObject, type ActionsApiPlayer, type ActionsApiTile } from './api/ActionsApi';
import { EventsApi, type ApiEvent } from './api/EventsApi';
import { GameApi, type GameApiGame, type GameApiPlayer, type GameApiTile } from './api/GameApi';
import { LoggerApi } from './api/LoggerApi';
import { ProductionApi, type ProductionContract } from './api/ProductionApi';
import { PlayerApi } from './api/PlayerApi';
import { requireHouseAiFamily, type AiFamily } from './ai/AiControlPolicy';
import { BotContext } from './bot/BotContext';

interface BotManagerCombatant {
  isAi: boolean;
  name: string;
  aiFamily?: AiFamily;
  aiDifficulty?: unknown;
}

interface BotManagerBot {
  name: string;
  getDebugMode(): boolean;
  onGameEvent(event: ApiEvent, gameApi: GameApi): void;
  onGameStart(gameApi: GameApi): void;
  onGameTick(gameApi: GameApi): void;
  setActionsApi(actions: unknown): void;
  setDebugMode(enabled: boolean): void;
  setGameApi(gameApi: GameApi): void;
  setLogger(logger: unknown): void;
  setProductionApi(production: unknown): void;
  setContext?(context: unknown): void;
  onGameInit?(gameApi: GameApi): void;
}

interface BotManagerBotFactory {
  /** Return typed loosely — BotFactory exposes a narrower BotInstance surface. */
  create(combatant: BotManagerCombatant): BotManagerBot | { name: string };
}

type BotManagerGame = GameApiGame<GameApiTile, GameApiPlayer<GameApiTile>> &
  ActionsApiGame<ActionsApiTile, ActionsApiObject<ActionsApiTile>, ActionsApiPlayer> & {
    currentTick: number;
    gameOpts: GameApiGame['gameOpts'];
    events: {
      subscribe(listener: (event: unknown) => void): () => void;
    };
    getAiPlayerName(index: number): string | undefined;
    getCombatants(): BotManagerCombatant[];
    getPlayerByName(name: string): { production: ProductionContract };
  };

interface BotAction {
  player: { name: string };
  print(): string | undefined;
  process(): void;
}

interface BotActionQueue {
  dequeueAll(): BotAction[];
  push(...actions: BotAction[]): void;
}

interface BotDebugIndex {
  value: number;
  onChange: {
    subscribe(listener: (index: number) => void): void;
    unsubscribe(listener: (index: number) => void): void;
  };
}

interface BotActionLogger {
  debug(message: string): void;
}

export class BotManager {
  static factory(
    actionFactory: unknown,
    botFactory: BotManagerBotFactory | { create(combatant: BotManagerCombatant): BotManagerBot },
    botDebugIndex: BotDebugIndex | { value: number; onChange: BotDebugIndex['onChange'] },
    actionLogger: BotActionLogger | { debug(message: string): void },
  ): BotManager {
    return new this(
      actionFactory,
      new ActionQueue<BotAction>() as BotActionQueue,
      botFactory,
      botDebugIndex,
      actionLogger,
    );
  }

  gameApi: GameApi | undefined;
  bots = new Map<BotManagerCombatant, BotManagerBot>();
  disposables = new CompositeDisposable();
  constructor(
    private readonly actionFactory: unknown,
    readonly actionQueue: BotActionQueue,
    private readonly botFactory: BotManagerBotFactory,
    private readonly botDebugIndex: BotDebugIndex,
    private readonly actionLogger: BotActionLogger,
  ) {}

  init(game: BotManagerGame): void {
    const gameApi = (this.gameApi = new GameApi(game, true));
    const events = new EventsApi(game.events);
    // The training dummy is the only AI using GameAPI. Scripted houses run independently.
    for (const combatant of game.getCombatants()) {
      if (requireHouseAiFamily(combatant) !== 'engineVision') continue;
      this.bots.set(combatant, this.botFactory.create(combatant) as BotManagerBot);
    }
    this.updateDebugBotIndex(this.botDebugIndex.value, game);
    const onDebugBotIndexChange = (index: number): void => this.updateDebugBotIndex(index, game);
    this.botDebugIndex.onChange.subscribe(onDebugBotIndexChange);
    this.disposables.add(() => this.botDebugIndex.onChange.unsubscribe(onDebugBotIndexChange));
    events.subscribe((event) => this.bots.forEach((bot) => bot.onGameEvent(event, gameApi)));
    this.disposables.add(events);

    for (const bot of this.bots.values()) {
      const actionsApi = new ActionsApi(
        game,
        this.actionFactory as ActionsApiActionFactory<ActionsApiAction>,
        this.actionQueue as unknown as ActionsApiAction[],
        bot,
      );
      const production = new ProductionApi(game.getPlayerByName(bot.name).production as unknown as ProductionContract);
      const player = new PlayerApi(
        bot.name,
        gameApi,
        actionsApi,
        production,
      );
      const logger = new LoggerApi(AppLogger.get(bot.name), gameApi);
      bot.setGameApi(gameApi);
      bot.setActionsApi(player.actions);
      bot.setProductionApi(player.production);
      bot.setLogger(logger);
      bot.setContext?.(new BotContext(gameApi, player, logger));
      bot.onGameInit?.(gameApi);
    }
  }

  onGameStart(): void {
    if (!this.gameApi) throw new Error('Bot manager is not initialized');
    for (const bot of this.bots.values()) bot.onGameStart(this.gameApi);
  }

  update(game: BotManagerGame): void {
    let actionQueueStartedAt: number | undefined;
    try { actionQueueStartedAt = runtimePerformanceMonitor.begin('botActionQueue'); } catch { /* Diagnostic only. */ }
    const queuedActions = this.actionQueue.dequeueAll();
    try { runtimePerformanceMonitor.increment('botActionsProcessed', queuedActions.length); } catch { /* Diagnostic only. */ }
    for (const action of queuedActions) {
      action.process();
      const message = action.print();
      if (message) this.actionLogger.debug(`(${action.player.name})@${game.currentTick}: ` + message);
    }
    let botDecisionStartedAt: number | undefined;
    try {
      if (actionQueueStartedAt !== undefined) runtimePerformanceMonitor.end('botActionQueue', actionQueueStartedAt);
      botDecisionStartedAt = runtimePerformanceMonitor.begin('botDecision');
    } catch { /* Diagnostic only. */ }
    const mix = emptyWatchdogBotMix();
    const costs: WatchdogBotTickCost[] = [];
    let decisionCalls = 0;
    let slot = 0;
    const botCount = this.bots.size;
    for (const [combatant, bot] of this.bots) {
      const library = botLibraryIdForDifficulty(combatant.aiDifficulty);
      const difficulty = watchdogBotDifficultyOf(combatant.aiDifficulty);
      if (library) mix[library] += 1;
      const runDecision = shouldRunBotDecision(game.currentTick, slot, botCount);
      slot += 1;
      if (!runDecision) continue;
      decisionCalls += 1;
      let countersBefore: Record<string, number> | undefined;
      let slotStartedAt: number | undefined;
      try {
        countersBefore = runtimePerformanceMonitor.snapshotTurnCounters();
        slotStartedAt = monotonicNow();
      } catch { /* Diagnostic only. */ }
      bot.onGameTick(this.gameApi!);
      try {
        if (slotStartedAt !== undefined && countersBefore && library && difficulty) {
          const decisionMs = monotonicNow() - slotStartedAt;
          const countersAfter = runtimePerformanceMonitor.snapshotTurnCounters();
          costs.push({
            library,
            difficulty,
            decisionMs,
            visibleUnitQueries: counterDelta(countersAfter, countersBefore, 'visibleUnitQueries'),
            visibleWorldObjectsScanned: counterDelta(countersAfter, countersBefore, 'visibleWorldObjectsScanned'),
            pathCalls: counterDelta(countersAfter, countersBefore, 'pathCalls'),
          });
        }
      } catch { /* Diagnostic only. */ }
    }
    try {
      runtimePerformanceMonitor.increment('botDecisionCalls', decisionCalls);
      if (botDecisionStartedAt !== undefined) runtimePerformanceMonitor.end('botDecision', botDecisionStartedAt);
      if (this.bots.size > 0) {
        runtimePerformanceMonitor.recordBotDecisionBreakdown({
          mix,
          bots: costs,
        });
      }
    } catch { /* Diagnostic only. */ }
  }

  updateDebugBotIndex(index: number, game: BotManagerGame): void {
    const botName = index > 0 ? game.getAiPlayerName(index) : undefined;
    for (const bot of this.bots.values()) bot.setDebugMode(bot.name === botName);
  }

  dispose(): void {
    this.gameApi = undefined;
    this.bots.clear();
    this.disposables.dispose();
  }

}

/** One full think per tick when several bots share the session. A lone bot stays on every tick. */
export function shouldRunBotDecision(tick: number, slot: number, botCount: number): boolean {
  if (botCount <= 1) return true;
  return tick % botCount === slot;
}

function monotonicNow(): number {
  return globalThis.performance?.now?.() ?? Date.now();
}

function counterDelta(after: Record<string, number>, before: Record<string, number>, key: string): number {
  return (after[key] ?? 0) - (before[key] ?? 0);
}
