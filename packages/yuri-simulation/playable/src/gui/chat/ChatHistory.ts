import { ChatRecipientType } from '../../network/chat/ChatMessage';
import type { ChatMessage, ChatRecipient } from '../../network/chat/ChatMessage';
import { RECIPIENT_ALL } from '../../network/gservConfig';
import { BoxedVar } from '../../util/BoxedVar';
import { EventDispatcher } from '../../util/event';
import type { EventLike } from '../../util/event';

let __export_ChatHistory: typeof n;
class n {
  lastWhisperFrom: BoxedVar<string | undefined>;
  lastWhisperTo: BoxedVar<string | undefined>;
  lastComposeTarget: BoxedVar<ChatRecipient>;
  messages: ChatMessage[];
  _onNewMessage: EventDispatcher<ChatMessage, n>;

  constructor() {
    ((this.lastWhisperFrom = new BoxedVar<string | undefined>(undefined)),
      (this.lastWhisperTo = new BoxedVar<string | undefined>(undefined)),
      (this.lastComposeTarget = new BoxedVar<ChatRecipient>({
        type: ChatRecipientType.Channel,
        name: RECIPIENT_ALL,
      })),
      (this.messages = []),
      (this._onNewMessage = new EventDispatcher()));
  }

  get onNewMessage(): EventLike<ChatMessage, n> {
    return this._onNewMessage.asEvent();
  }

  addChatMessage(message: ChatMessage): void {
    (this.messages.push(message), this._onNewMessage.dispatch(this, message));
  }

  getAll(): ChatMessage[] {
    return this.messages;
  }
}
__export_ChatHistory = n;
export { __export_ChatHistory as ChatHistory };
export type ChatHistoryInstance = n;
