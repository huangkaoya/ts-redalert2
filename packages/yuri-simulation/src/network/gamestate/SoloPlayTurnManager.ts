import * as GameModule from '../../game/Game';
import * as GameSpeedModule from '../../game/GameSpeed';
import * as NoActionModule from '../../game/action/NoAction';
import type { GameAction, GameActionPlayer } from '../../game/action/GameAction';
import { LocalSkirmishActionQueue } from '../../game/action/LocalSkirmishActionQueue';
import { isSkirmishTestBattleAction } from '../../game/action/SkirmishTestActionPolicy';
import type { ReplayRecorder } from './ReplayRecorder';
import type { GameActionLogger, GameActionQueue, GameSpeedValue } from './TurnManagerContracts';

type GameLike = {
  currentTick: number;
  status: number;
  speed: GameSpeedValue;
  desiredSpeed: GameSpeedValue;
  update(): void;
  canCommandSkirmishTestHouse?(player: GameActionPlayer): boolean;
  getPlayerNumber?(player: GameActionPlayer): number;
  clearSkirmishTestFullMapPreview?(): void;
};

const GameStatus: {
  Started: number;
  Ended: number;
} = GameModule.GameStatus;
const GameSpeed: {
  BASE_TICKS_PER_SECOND: number;
} = GameSpeedModule.GameSpeed;
const NoAction: {
  new (): GameAction;
} = NoActionModule.NoAction;

export class SoloPlayTurnManager {
  private errorState = false;
  private gameSpeedChanged = false;
  private gameTurnMillis = 0;
  private testPaused = false;
  private testStepPending = false;

  private onGameSpeedChanged = (): void => {
    this.gameSpeedChanged = true;
  };

  constructor(
    private game: GameLike,
    private currentPlayer: GameActionPlayer,
    private inputActions: GameActionQueue,
    private actionLogger: GameActionLogger | undefined,
    private replayRecorder: ReplayRecorder,
  ) {}

  init(): void {
    this.game.desiredSpeed.onChange.subscribe(this.onGameSpeedChanged);
    this.computeGameTurn(this.game.speed.value);
  }

  computeGameTurn(speed: number): void {
    this.gameTurnMillis = 1000 / (speed * GameSpeed.BASE_TICKS_PER_SECOND);
  }

  setErrorState(): void {
    this.errorState = true;
  }

  getErrorState(): boolean {
    return this.errorState;
  }

  getTurnMillis(): number {
    return this.gameTurnMillis;
  }

  setTestPaused(paused: boolean): void {
    if (!(this.inputActions instanceof LocalSkirmishActionQueue)) return;
    this.testPaused = paused;
    if (!paused) this.testStepPending = false;
  }

  isTestPaused(): boolean {
    return this.testPaused;
  }

  stepTestTick(): boolean {
    if (!this.testPaused || this.testStepPending || this.errorState || this.game.status !== GameStatus.Started)
      return false;
    this.testStepPending = true;
    return true;
  }

  hasPendingTestStep(): boolean {
    return this.testStepPending;
  }

  doGameTurn(_timestamp: number): boolean | void {
    if (this.errorState) return;
    if (this.testPaused && !this.testStepPending) return false;
    this.testStepPending = false;

    if (this.game.status !== GameStatus.Ended) {
      if (this.inputActions instanceof LocalSkirmishActionQueue) {
        this.processSkirmishTestActions(this.inputActions);
      } else {
        const actions = this.inputActions.dequeueAll();
        if (actions.length) this.replayRecorder.recordActions(this.game.currentTick, actions);
        else actions.push(new NoAction());
        this.processActions(actions);
      }
    }

    this.game.update();
    if (this.gameSpeedChanged) {
      this.game.speed.value = this.game.desiredSpeed.value;
      this.computeGameTurn(this.game.speed.value);
      this.gameSpeedChanged = false;
    }
  }

  processActions(actions: GameAction[]): void {
    actions.forEach(action => this.processAction(action, this.currentPlayer));
  }

  private processSkirmishTestActions(queue: LocalSkirmishActionQueue<GameAction>): void {
    if (!this.game.getPlayerNumber || !this.game.canCommandSkirmishTestHouse)
      throw new Error('Local skirmish test actions require House authorization');
    // Pending UI toggles affect hover while paused. The simulation replays
    // the queued transitions in order before applying any following command.
    this.game.clearSkirmishTestFullMapPreview?.();
    for (const { action, actor } of queue.dequeueAttributedActions()) {
      if (!isSkirmishTestBattleAction(action.actionType) || !this.game.canCommandSkirmishTestHouse(actor)) continue;
      const playerId = this.game.getPlayerNumber(actor);
      this.replayRecorder.recordSkirmishTestAction(this.game.currentTick, playerId, action);
      this.processAction(action, actor);
    }
  }

  private processAction(action: GameAction, actor: GameActionPlayer): void {
    action.player = actor;
    action.process();
    const message = action.print();
    if (message) this.actionLogger?.debug(`(${actor.name})@${this.game.currentTick}: ` + message);
  }

  dispose(): void {
    this.game.desiredSpeed.onChange.unsubscribe(this.onGameSpeedChanged);
  }
}
