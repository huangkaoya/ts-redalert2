import * as ActionTypeModule from '../../game/action/ActionType';
import { Parser } from '../gameopt/Parser';
import { Serializer } from '../gameopt/Serializer';
import type { SerializableAction } from './ActionSerializer';
import { ActionSerializer } from './ActionSerializer';
import type { PlayerActionPayload } from './PlayerActionPayload';
import type { Replay } from './Replay';
import { ChatMessageReplayEvent } from './replay/ChatMessageReplayEvent';
import { TauntReplayEvent } from './replay/TauntReplayEvent';
import { TurnActionsReplayEvent } from './replay/TurnActionsReplayEvent';

const ActionType: {
  NoAction: number;
} = ActionTypeModule.ActionType;

type HumanPlayer = {
  name: string;
};

export class ReplayRecorder {
  constructor(
    private replay: Replay,
    private playerId: number,
    private humanPlayers: HumanPlayer[],
    private actionSerializer: ActionSerializer,
  ) {}

  recordActions(tickNo: number, actions: SerializableAction[] | Map<number, PlayerActionPayload[]>): void {
    if (Array.isArray(actions)) {
      const event = new TurnActionsReplayEvent(new Parser(), new Serializer(), tickNo);
      event.payload = [[this.playerId, actions.map((action) => this.actionSerializer.getActionPayload(action))]];
      this.replay.writeEvent(event);
    } else if (this.hasActualActions(actions)) {
      const event = new TurnActionsReplayEvent(new Parser(), new Serializer(), tickNo);
      event.payload = [...actions].map(([playerId, actions]) => [playerId, actions]);
      this.replay.writeEvent(event);
    }
  }

  recordSkirmishTestAction(tickNo: number, playerId: number, action: SerializableAction): void {
    // A tick can contain commands from A, B, then A again. Separate events
    // preserve enqueue order instead of regrouping all commands by House.
    if (action.actionType === ActionType.NoAction) return;
    const event = new TurnActionsReplayEvent(new Parser(), new Serializer(), tickNo);
    event.payload = [[playerId, [this.actionSerializer.getActionPayload(action)]]];
    this.replay.writeEvent(event);
  }

  recordChatMessage(tickNo: number, playerName: string, message: string): void {
    const event = new ChatMessageReplayEvent(tickNo);
    event.payload = {
      playerId: this.humanPlayers.findIndex((player) => player.name === playerName),
      message,
    };
    this.replay.writeEvent(event);
  }

  recordTaunt(tickNo: number, playerName: string, tauntNo: number): void {
    const event = new TauntReplayEvent(tickNo);
    event.payload = {
      playerId: this.humanPlayers.findIndex((player) => player.name === playerName),
      tauntNo,
    };
    this.replay.writeEvent(event);
  }

  hasActualActions(actions: Map<number, PlayerActionPayload[]>): boolean {
    return !![...actions.values()].find((actions) => actions.find((action) => action.id !== ActionType.NoAction));
  }
}
