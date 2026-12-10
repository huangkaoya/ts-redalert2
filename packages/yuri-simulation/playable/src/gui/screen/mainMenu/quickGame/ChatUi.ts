import { OperationCanceledError } from '@puzzl/core/lib/async/cancellation';
import { Task } from '@puzzl/core/lib/async/Task';
import { ChannelType } from '../../../../engine/sound/ChannelType';
import { SoundKey } from '../../../../engine/sound/SoundKey';
import { ChatRecipientType, type ChatMessage } from '../../../../network/chat/ChatMessage';
import type { PlayerProfile } from '../../../../network/ladder/PlayerProfile';
import type { WLadderService } from '../../../../network/ladder/WLadderService';
import { MAX_LIST_SEARCH_COUNT } from '../../../../network/ladder/wladderConfig';
import type { WolChannelEvent, WolChannelUsers, WolUser } from '../../../../network/WolConnection';
import { dedupeLobbyUsers, lobbyUserKey, replaceLobbyUsers } from '../../../../network/lobbyUserList';
import { CompositeDisposable } from '../../../../util/disposable/CompositeDisposable';
import { isContentSafetyMode, isServerSystemNotice } from '../../../../util/contentSafety';
import { Throttle } from '../../../../util/time';
import { ChatHistory } from '../../../chat/ChatHistory';
import type { ChatDisplayMessage } from '../../../component/Chat';
import { IMPLICIT_CHANNEL_NAME, type ChatInputSubmission } from '../../../component/ChatInput';
import type { MainMenuStrings } from '../MainMenuScreenTypes';

interface ChatEvent<T> {
  subscribe(listener: (payload: T) => void): void;
  unsubscribe(listener: (payload: T) => void): void;
}

interface ChatWolConfig {
  getAllQuickMatchChannelIds(): number[];
  getGlobalChannelPass(): string;
  getQuickMatchBotName(): string;
  getClientChannelType(): number;
}

interface ChatWolConnection {
  getCurrentUser(): string | undefined;
  getServerName(): string | undefined;
  isOpen(): boolean;
  joinChannel(channelName: string, password?: string): Promise<void>;
  leaveChannel(channelName: string): void;
  partyInvite(user: string): void;
  sendChatMessage(message: string, recipient: ChatInputSubmission['recipient']): void;
  onChannelUsers: ChatEvent<WolChannelUsers>;
  onChatMessage: ChatEvent<ChatMessage>;
  onJoinChannel: ChatEvent<WolChannelEvent>;
  onLeaveChannel: ChatEvent<WolChannelEvent>;
}

interface ChatWolService {
  getConfig(): ChatWolConfig;
}

type ChatLadderService = Pick<WLadderService, 'getUrl' | 'listSearch'>;

interface ChatSound {
  play(sound: SoundKey, channel: ChannelType): unknown;
}

export interface ChatUiViewProps {
  channels: string[];
  chatHistory: InstanceType<typeof ChatHistory>;
  localUsername: string | undefined;
  messages: ChatDisplayMessage[];
  onInviteToTeam(user: WolUser): void;
  onSendMessage(message: ChatInputSubmission): void;
  playerProfiles: ReadonlyMap<string, PlayerProfile>;
  strings: MainMenuStrings;
  users: WolUser[];
}

export class ChatUi {
  private readonly disposables = new CompositeDisposable();
  private readonly chatHistory = new ChatHistory();
  private readonly playerProfiles = new Map<string, PlayerProfile>();
  private ranksUpdateTask: Task<void> | undefined;
  private channelName: string | undefined;
  private users: WolUser[] = [];

  constructor(
    private messages: ChatDisplayMessage[],
    private readonly updateView: (props?: Partial<ChatUiViewProps>) => void,
    private readonly wolConfig: ChatWolConfig,
    private readonly wolCon: ChatWolConnection,
    private readonly wolService: ChatWolService,
    private readonly wladderService: ChatLadderService,
    private readonly strings: MainMenuStrings,
    private readonly sound: ChatSound,
  ) {}

  private readonly onChannelJoinLeave = (event: WolChannelEvent): void => {
    let channelName = event.channel;
    const lobby = channelName.match(/#Lob (\d+) (\d)/i);
    if (lobby) {
      const [, channelType, lobbyNumber] = lobby.map(Number);
      if (this.wolConfig.getAllQuickMatchChannelIds().includes(channelType)) return;
      channelName = this.strings.get('TXT_LOB_' + (lobbyNumber + 1));
    }
    if (event.user.name === this.wolCon.getCurrentUser()) {
      this.addSystemMessage(this.strings.get(event.type === 'join' ? 'TXT_JOINED_S' : 'TXT_YOULEFT', channelName));
    } else if (event.channel === this.channelName) {
      const key = lobbyUserKey(event.user.name);
      const next = this.users.filter((user) => lobbyUserKey(user.name) !== key);
      if (event.type === 'join') next.push(event.user);
      replaceLobbyUsers(this.users, next);
      this.updateView();
      this.refreshPlayerRanks();
    }
  };

  private readonly onChannelUsers = (event: WolChannelUsers): void => {
    if (event.channelName === this.channelName) {
      this.users = dedupeLobbyUsers(event.users);
      this.updateView({ users: this.users });
      this.refreshPlayerRanks();
    }
  };

  private readonly onChannelMessage = (message: ChatMessage): void => {
    if ([message.from, message.to.name].includes(this.wolConfig.getQuickMatchBotName())) return;
    if (isContentSafetyMode() && message.to.type !== ChatRecipientType.Whisper) {
      if (isServerSystemNotice(message, this.wolCon.getServerName())) this.addSystemMessage(message.text);
      return;
    }
    if (message.to.type === ChatRecipientType.Page || message.to.type === ChatRecipientType.Whisper) {
      this.sound.play(SoundKey.IncomingMessage, ChannelType.Ui);
    }
    this.messages.push({
      ...message,
      operator: this.users.find((user) => user.name === message.from)?.operator,
    });
    this.updateView();
    if (
      message.to.type === ChatRecipientType.Whisper &&
      message.to.name !== this.wolCon.getServerName() &&
      message.from !== this.wolCon.getCurrentUser()
    ) {
      this.chatHistory.lastWhisperFrom.value = message.from;
    }
  };

  async loadChannel(cancellation: { isCancelled(): boolean }): Promise<void> {
    this.channelName = undefined;
    this.users = [];
    this.wolCon.onJoinChannel.subscribe(this.onChannelJoinLeave);
    this.wolCon.onLeaveChannel.subscribe(this.onChannelJoinLeave);
    this.wolCon.onChannelUsers.subscribe(this.onChannelUsers);
    this.wolCon.onChatMessage.subscribe(this.onChannelMessage);
    const config = this.wolService.getConfig();
    const channelName = `#Lob ${config.getClientChannelType()} 0`;
    this.channelName = channelName;
    await this.wolCon.joinChannel(channelName, config.getGlobalChannelPass());
    if (cancellation.isCancelled()) {
      this.channelName = undefined;
      if (this.wolCon.isOpen()) this.wolCon.leaveChannel(channelName);
      return;
    }
    this.playerProfiles.clear();
    this.updateView({
      channels: [channelName],
      users: this.users,
    });
  }

  getViewProps(): ChatUiViewProps {
    return {
      strings: this.strings,
      messages: this.messages,
      chatHistory: this.chatHistory,
      channels: this.channelName ? [this.channelName] : [],
      localUsername: this.wolCon.getCurrentUser(),
      users: this.users,
      playerProfiles: this.playerProfiles,
      onSendMessage: (message) => {
        if (isContentSafetyMode() && message.recipient.type !== ChatRecipientType.Whisper) return;
        if (!message.value.length) {
          this.addSystemMessage(this.strings.get('TXT_ENTER_MESSAGE'));
        } else if (message.recipient.type !== ChatRecipientType.Channel || message.recipient.name !== IMPLICIT_CHANNEL_NAME) {
          if (this.wolCon.isOpen()) {
            this.wolCon.sendChatMessage(message.value, message.recipient);
            if (message.recipient.type === ChatRecipientType.Whisper) {
              this.chatHistory.lastWhisperTo.value = message.recipient.name;
            }
          }
        } else {
          this.addSystemMessage(this.strings.get('TXT_NOT_IN_CHAN'));
        }
      },
      onInviteToTeam: (user) => {
        this.wolCon.partyInvite(user.name);
      },
    };
  }

  addSystemMessage(message: string): void {
    this.messages.push({ text: message });
    this.updateView();
  }

  refreshPlayerRanks(): void {
    if (this.wladderService.getUrl()) {
      this.ranksUpdateTask?.cancel();
      const task = (this.ranksUpdateTask = new Task<void>(async (cancellation) => {
        const missingProfiles = this.users.map((user) => user.name).filter((name) => !this.playerProfiles.has(name));
        if (missingProfiles.length) {
          while (missingProfiles.length > 0) {
            const names = missingProfiles.splice(0, MAX_LIST_SEARCH_COUNT);
            const profiles = await this.wladderService.listSearch(names, cancellation);
            if (cancellation.isCancelled()) return;
            for (const profile of profiles) this.playerProfiles.set(profile.name, profile);
          }
          this.updateView();
        }
      }));
      task.start().catch((error) => {
        if (!(error instanceof OperationCanceledError)) console.error(error);
      });
    }
  }

  dispose(): void {
    this.disposables.dispose();
    if (this.ranksUpdateTask) {
      this.ranksUpdateTask.cancel();
      this.ranksUpdateTask = undefined;
    }
    if (this.wolCon.isOpen() && this.channelName) this.wolCon.leaveChannel(this.channelName);
    this.wolCon.onJoinChannel.unsubscribe(this.onChannelJoinLeave);
    this.wolCon.onLeaveChannel.unsubscribe(this.onChannelJoinLeave);
    this.wolCon.onChannelUsers.unsubscribe(this.onChannelUsers);
    this.wolCon.onChatMessage.unsubscribe(this.onChannelMessage);
    this.channelName = undefined;
    this.messages = [];
    this.users = [];
    this.playerProfiles.clear();
  }
}

const descriptor = Object.getOwnPropertyDescriptor(ChatUi.prototype, 'refreshPlayerRanks');
if (descriptor) {
  Throttle(5000)(ChatUi.prototype, 'refreshPlayerRanks', descriptor);
  Object.defineProperty(ChatUi.prototype, 'refreshPlayerRanks', descriptor);
}
