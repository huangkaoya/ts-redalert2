import type { Parser } from '../../gameopt/Parser';
import type { Serializer } from '../../gameopt/Serializer';
import { ChatMessageReplayEvent } from './ChatMessageReplayEvent';
import { ReplayEvent } from './ReplayEvent';
import { ReplayEventType } from './ReplayEventType';
import { TauntReplayEvent } from './TauntReplayEvent';
import { TurnActionsReplayEvent } from './TurnActionsReplayEvent';

export class ReplayEventFactory {
  constructor(
    private gameOptsParser: Parser,
    private gameOptsSerializer: Serializer,
  ) {}

  create(type: ReplayEventType, tickNo: number): ReplayEvent {
    switch (type) {
      case ReplayEventType.TurnActions:
        return new TurnActionsReplayEvent(this.gameOptsParser, this.gameOptsSerializer, tickNo);
      case ReplayEventType.ChatMessage:
        return new ChatMessageReplayEvent(tickNo);
      case ReplayEventType.Taunt:
        return new TauntReplayEvent(tickNo);
      default:
        throw new Error(`Unsupported replay event type "${type}" at game tick "${tickNo}"`);
    }
  }
}
