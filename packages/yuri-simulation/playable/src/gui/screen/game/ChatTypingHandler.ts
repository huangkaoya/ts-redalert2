import { ChatRecipientType } from '../../../network/chat/ChatMessage';
import { RECIPIENT_TEAM } from '../../../network/gservConfig';
import { CONTENT_SAFETY_CHAT_NOTICE, isContentSafetyMode } from '../../../util/contentSafety';
import type { ChatHistoryInstance } from '../../chat/ChatHistory';
import type { ComposingMessageList } from './component/hud/viewmodel/MessageList';

interface Pausable {
  pause(): void;
  unpause(): void;
}

let __export_ChatTypingHandler: typeof s;
class s {
  keyboardHandler: Pausable;
  arrowScrollHandler: Pausable;
  messageList: ComposingMessageList;
  chatHistory: ChatHistoryInstance;
  isTyping: boolean;

  constructor(
    keyboardHandler: Pausable,
    arrowScrollHandler: Pausable,
    messageList: ComposingMessageList,
    chatHistory: ChatHistoryInstance,
  ) {
    ((this.keyboardHandler = keyboardHandler),
      (this.arrowScrollHandler = arrowScrollHandler),
      (this.messageList = messageList),
      (this.chatHistory = chatHistory),
      (this.isTyping = !1));
  }

  startTyping(): void {
    if (isContentSafetyMode()) {
      (this.messageList as ComposingMessageList & { addSystemMessage?(text: string, color: string): void }).addSystemMessage?.(
        CONTENT_SAFETY_CHAT_NOTICE,
        'yellow',
      );
      return;
    }
    this.isTyping ||
      (this.keyboardHandler.pause(),
      this.arrowScrollHandler.pause(),
      (this.messageList.isComposing = !0),
      (this.isTyping = !0));
  }

  endTyping(): void {
    this.isTyping &&
      (this.keyboardHandler.unpause(),
      this.arrowScrollHandler.unpause(),
      (this.messageList.isComposing = !1),
      (this.isTyping = !1));
  }

  handleKeyDown(event: Pick<KeyboardEvent, 'key'>): void {
    this.isTyping ||
      ('Enter' === event.key
        ? this.startTyping()
        : 'Backspace' === event.key &&
          ((this.chatHistory.lastComposeTarget.value = {
            type: ChatRecipientType.Channel,
            name: RECIPIENT_TEAM,
          }),
          this.startTyping()));
  }

  handleKeyUp(_event: Pick<KeyboardEvent, 'key'>): void {}

  dispose(): void {
    (this.keyboardHandler.unpause(), this.arrowScrollHandler.unpause(), (this.messageList.isComposing = !1));
  }
}
__export_ChatTypingHandler = s;
export { __export_ChatTypingHandler as ChatTypingHandler };
