import { ChatHistory } from '../../chat/ChatHistory';
import { ChatMessageFormat } from '../../chat/ChatMessageFormat';
import { MessageList } from './component/hud/viewmodel/MessageList';
import { GservConnection } from '../../../network/GservConnection';
import { ChatMessage, ChatRecipient, ChatRecipientType } from '../../../network/chat/ChatMessage';
import { RECIPIENT_ALL, RECIPIENT_TEAM } from '../../../network/gservConfig';
import { ReplayRecorder } from '../../../network/gamestate/ReplayRecorder';
import { CompositeDisposable } from '../../../util/disposable/CompositeDisposable';
import { isContentSafetyMode } from '../../../util/contentSafety';

interface ChatPlayer {
  name: string;
  isAi: boolean;
  color: {
    asHexString(): string;
  };
}

interface ChatGame {
  currentTick: number;
  alliances: {
    getAllies(player: ChatPlayer): ChatPlayer[];
  };
  getPlayerByName(name: string): ChatPlayer;
}

interface ChatWolConnection {
  getCurrentUser(): string | undefined;
  getServerName(): string | undefined;
  isOpen(): boolean;
  onChatMessage: {
    subscribe(listener: (message: ChatMessage) => void): void;
    unsubscribe(listener: (message: ChatMessage) => void): void;
  };
  privmsg(recipients: string[], message: string): void;
}

export class ChatNetHandler {
  private readonly disposables = new CompositeDisposable();

  private readonly handleMessage = (message: ChatMessage): void => {
    const isServerNotice =
      message.to.type === ChatRecipientType.Page &&
      (message.from === this.gservCon.getServerName() || message.from === this.wolCon.getServerName());
    const isWhisper = message.to.type === ChatRecipientType.Whisper;
    if (isContentSafetyMode() && !isServerNotice && !isWhisper) {
      return;
    }

    if (message.from === this.localPlayer.name && message.to.type === ChatRecipientType.Whisper) {
      this.messageList.addChatMessage(this.chatMessageFormat.formatPrefixPlain(message) + ' ' + message.text, 'mediumpurple');
      this.chatHistory.addChatMessage(message);
      return;
    }

    const prefix = this.chatMessageFormat.formatPrefixPlain(message);
    let color: string;
    if (
      message.to.type !== ChatRecipientType.Page ||
      (message.from !== this.gservCon.getServerName() && message.from !== this.wolCon.getServerName())
    ) {
      let senderName: string;
      if (message.to.type === ChatRecipientType.Whisper) {
        senderName = message.from;
        color = 'mediumpurple';
      } else {
        if (message.to.type !== ChatRecipientType.Channel || ![RECIPIENT_ALL, RECIPIENT_TEAM].includes(message.to.name)) return;
        const player = this.game.getPlayerByName(message.from);
        senderName = player.name;
        color = player.color.asHexString();
      }
      if (this.mutedPlayers.has(senderName)) return;
    } else {
      color = 'yellow';
    }

    if (message.to.type === ChatRecipientType.Channel && message.to.name === RECIPIENT_ALL) {
      this.replayRecorder.recordChatMessage(this.game.currentTick, message.from, message.text);
    }
    this.messageList.addChatMessage(prefix + ' ' + message.text, color);
    this.chatHistory.addChatMessage(message);
    if (
      message.to.type === ChatRecipientType.Whisper &&
      message.to.name !== this.wolCon.getServerName() &&
      message.to.name !== this.gservCon.getServerName()
    ) {
      this.chatHistory.lastWhisperFrom.value = message.from;
    }
  };

  constructor(
    private readonly gservCon: GservConnection,
    private readonly wolCon: ChatWolConnection,
    private readonly messageList: InstanceType<typeof MessageList>,
    private readonly chatHistory: InstanceType<typeof ChatHistory>,
    private readonly chatMessageFormat: ChatMessageFormat,
    private readonly localPlayer: ChatPlayer,
    private readonly game: ChatGame,
    private readonly replayRecorder: ReplayRecorder,
    private readonly mutedPlayers: ReadonlySet<string>,
  ) {}

  init(): void {
    this.wolCon.onChatMessage.subscribe(this.handleMessage);
    this.disposables.add(() => this.wolCon.onChatMessage.unsubscribe(this.handleMessage));
    this.gservCon.onChatMessage.subscribe(this.handleMessage);
    this.disposables.add(() => this.gservCon.onChatMessage.unsubscribe(this.handleMessage));
  }

  private canSendGservMessage(): boolean {
    if (!this.gservCon.isOpen()) {
      console.warn("Can't send chat message. Network connection is already closed.");
      return false;
    }
    if (!this.gservCon.getCurrentUser()) {
      console.warn("Can't send chat message. Network connection is not logged in.");
      return false;
    }
    return true;
  }

  submitMessage(message: string, recipient: ChatRecipient): void {
    if (isContentSafetyMode() && recipient.type !== ChatRecipientType.Whisper) return;
    if (recipient.type === ChatRecipientType.Channel && recipient.name === RECIPIENT_ALL) {
      if (message.startsWith('/')) {
        const currentUser = this.wolCon.getCurrentUser();
        if (this.wolCon.isOpen() && currentUser) this.wolCon.privmsg([currentUser], message);
      } else {
        if (!this.canSendGservMessage()) return;
        this.gservCon.sayChannel(message);
      }
    } else if (recipient.type === ChatRecipientType.Channel && recipient.name === RECIPIENT_TEAM) {
      if (!this.canSendGservMessage()) return;
      const recipients = this.game.alliances
        .getAllies(this.localPlayer)
        .filter((player) => !player.isAi)
        .map((player) => player.name);
      this.gservCon.privmsg([...recipients, this.localPlayer.name], message);
    } else if (recipient.type === ChatRecipientType.Whisper && this.wolCon.isOpen()) {
      this.wolCon.privmsg([recipient.name], message);
      this.chatHistory.lastWhisperTo.value = recipient.name;
    }
  }

  dispose(): void {
    this.disposables.dispose();
  }
}
