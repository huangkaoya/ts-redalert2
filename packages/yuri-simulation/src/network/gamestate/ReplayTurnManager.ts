import * as EventModule from '../../util/event';
import type { EventLike } from '../../util/event';
import * as GameModule from '../../game/Game';
import * as GameSpeedModule from '../../game/GameSpeed';
import type { GameAction, GameActionPlayer } from '../../game/action/GameAction';
import { isSkirmishTestBattleAction } from '../../game/action/SkirmishTestActionPolicy';
import { getSkirmishTestMode } from '../../game/gameopts/SkirmishTestMode';
import type { Replay } from './Replay';
import { ReplayEvent } from './replay/ReplayEvent';
import { TurnActionsReplayEvent, type TurnActionsReplayPayload } from './replay/TurnActionsReplayEvent';
import type { GameActionFactory, GameActionLogger, GameSpeedValue } from './TurnManagerContracts';

const EventDispatcher: typeof EventModule.EventDispatcher = EventModule.EventDispatcher;

type GameLike = {
  currentTick: number;
  status: number;
  speed: GameSpeedValue;
  desiredSpeed: GameSpeedValue;
  update(): void;
  getPlayer(playerId: number): GameActionPlayer;
  canCommandSkirmishTestHouse?(player: GameActionPlayer): boolean;
};

const GameStatus: {
  Ended: number;
} = GameModule.GameStatus;
const GameSpeed: {
  BASE_TICKS_PER_SECOND: number;
} = GameSpeedModule.GameSpeed;

export class ReplayTurnManager {
  private errorState = false;
  private gameSpeedChanged = false;
  private gameTurnMillis = 0;
  private replayIterator!: IterableIterator<ReplayEvent>;
  private nextReplayEvent?: ReplayEvent;
  private isSkirmishTestReplay = false;
  private _onReplayEvent = new EventDispatcher<ReplayEvent>();

  get onReplayEvent(): EventLike<ReplayEvent> {
    return this._onReplayEvent.asEvent();
  }

  private onGameSpeedChanged = (): void => {
    this.gameSpeedChanged = true;
  };

  constructor(
    private game: GameLike,
    private replay: Replay,
    private actionFactory: GameActionFactory,
    private actionLogger?: GameActionLogger,
  ) {}

  init(): void {
    const options = this.replay.gameOpts;
    this.isSkirmishTestReplay = Boolean(options?.testMode);
    if (options?.testMode && (this.replay.gameId === undefined || !getSkirmishTestMode(this.replay.gameId, options) ||
        !this.game.canCommandSkirmishTestHouse)) {
      throw new Error('Local skirmish test replay requires a Yuri test match with House authorization');
    }
    this.game.desiredSpeed.onChange.subscribe(this.onGameSpeedChanged);
    this.computeGameTurn(this.game.speed.value);
    this.replayIterator = this.replay.getEvents().values();
    this.nextReplayEvent = this.replayIterator.next().value;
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

  doGameTurn(_timestamp: number): void {
    if (this.errorState) return;

    if (this.game.status !== GameStatus.Ended) {
      while (this.nextReplayEvent && this.nextReplayEvent.tickNo === this.game.currentTick) {
        if (this.nextReplayEvent instanceof TurnActionsReplayEvent) this.processActions(this.nextReplayEvent.payload);
        this._onReplayEvent.dispatch(this, this.nextReplayEvent);
        this.nextReplayEvent = this.replayIterator.next().value;
      }

      if (this.nextReplayEvent && this.nextReplayEvent.tickNo < this.game.currentTick) throw new Error('Replay event desync');

      if (this.replay.endTick !== undefined && this.replay.endTick + 1 <= this.game.currentTick) {
        this.game.status = GameStatus.Ended;
      } else {
        this.game.update();
        if (this.gameSpeedChanged) {
          this.game.speed.value = this.game.desiredSpeed.value;
          this.computeGameTurn(this.game.speed.value);
          this.gameSpeedChanged = false;
        }
      }
    } else {
      this.game.speed.value = 0;
    }
  }

  processActions(payload: TurnActionsReplayPayload): void {
    payload.forEach(([playerId, actions]) =>
      actions.forEach((payload) => {
        const actor = this.game.getPlayer(playerId);
        if (this.isSkirmishTestReplay &&
            (!isSkirmishTestBattleAction(payload.id) || !this.game.canCommandSkirmishTestHouse?.(actor)))
          throw new Error(`Invalid local skirmish test action by House ${playerId} at tick ${this.game.currentTick}`);
        const action = this.actionFactory.create(payload.id);
        action.player = actor;
        action.unserialize(payload.params);
        action.process();
        const message = action.print();
        if (message) this.actionLogger?.debug(`(${action.player.name})@${this.game.currentTick}: ` + message);
      }),
    );
  }

  dispose(): void {
    this.game.desiredSpeed.onChange.unsubscribe(this.onGameSpeedChanged);
  }
}
