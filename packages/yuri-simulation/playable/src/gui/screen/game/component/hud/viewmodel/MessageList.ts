import { EventDispatcher, type EventLike } from '../../../../../../util/event';

export interface MessageListPlayer {
  color: {
    asHexString(): string;
  };
}

export interface ComposingMessageList {
  isComposing: boolean;
}

export interface MessageListState extends ComposingMessageList {
  localPlayer: MessageListPlayer | undefined;
}

export interface HudMessage {
  text: string;
  color: string;
  time: number;
  animate: boolean;
  audible?: boolean;
  durationSeconds?: number;
  key?: string;
}

let __export_MessageList: typeof i;
class i implements MessageListState {
  messageDurationSeconds: number;
  maxMessages: number;
  localPlayer: MessageListPlayer | undefined;
  isComposing: boolean;
  messages: HudMessage[];
  _onNewMessage: EventDispatcher<HudMessage, i>;

  get onNewMessage(): EventLike<HudMessage, i> {
    return this._onNewMessage.asEvent();
  }

  constructor(messageDurationSeconds: number, maxMessages: number, localPlayer: MessageListPlayer | undefined) {
    ((this.messageDurationSeconds = messageDurationSeconds),
      (this.maxMessages = maxMessages),
      (this.localPlayer = localPlayer),
      (this.isComposing = !1),
      (this.messages = []),
      (this._onNewMessage = new EventDispatcher()));
  }

  addUiFeedbackMessage(text: string): void {
    const message: HudMessage = {
      text,
      color: this.localPlayer?.color.asHexString() ?? 'grey',
      time: Date.now(),
      animate: !1,
    };
    (this.messages.push(message), this._onNewMessage.dispatch(this, message));
  }

  addSystemMessage(text: string, playerOrColor: MessageListPlayer | string, durationSeconds?: number, key?: string): void {
    const message: HudMessage = {
      text,
      color: 'string' == typeof playerOrColor ? playerOrColor : playerOrColor.color.asHexString(),
      time: Date.now(),
      animate: !0,
      durationSeconds,
      ...(key ? { key } : {}),
    };
    (this.messages.push(message), this._onNewMessage.dispatch(this, message));
  }

  addMovieSubtitle(text: string, color: string, durationSeconds: number): void {
    const message: HudMessage = {
      text, color, time: Date.now(), animate: false, audible: true, durationSeconds,
    };
    this.messages.push(message);
    this._onNewMessage.dispatch(this, message);
  }

  addChatMessage(text: string, color: string): void {
    const message: HudMessage = {
      text,
      color,
      time: Date.now(),
      animate: !0,
    };
    (this.messages.push(message), this._onNewMessage.dispatch(this, message));
  }

  prune(): void {
    const now = Date.now();
    ((this.messages = this.messages.filter(
      (message) => message.time >= now - 1e3 * (message.durationSeconds ?? this.messageDurationSeconds),
    )),
      this.messages.splice(0, this.messages.length - this.maxMessages));
  }

  getAll(): HudMessage[] {
    return this.messages;
  }
}
__export_MessageList = i;
export { __export_MessageList as MessageList };
