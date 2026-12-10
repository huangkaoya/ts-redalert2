import * as Base64Module from '../../../util/Base64';
import * as stringUtil from '../../../util/string';
import { ReplayEvent } from './ReplayEvent';
import { ReplayEventType } from './ReplayEventType';

const Base64: {
  encode(value: string): string;
  decode(value: string): string;
} = Base64Module.Base64;
const binaryStringToUtf16: (value: string) => string = stringUtil.binaryStringToUtf16;
const utf16ToBinaryString: (value: string) => string = stringUtil.utf16ToBinaryString;

export interface ChatMessageReplayPayload {
  playerId: number;
  message: string;
}

export class ChatMessageReplayEvent extends ReplayEvent<ChatMessageReplayPayload> {
  constructor(tickNo: number) {
    super(ReplayEventType.ChatMessage, tickNo);
  }

  serialize(): string {
    return this.payload.playerId + ':' + Base64.encode(utf16ToBinaryString(this.payload.message));
  }

  unserialize(data: string): void {
    const [playerId, message] = data.split(':');
    this.payload = {
      playerId: Number(playerId),
      message: binaryStringToUtf16(Base64.decode(message)),
    };
  }
}
