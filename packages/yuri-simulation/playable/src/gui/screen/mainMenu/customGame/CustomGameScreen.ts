import { Task } from '@puzzl/core/lib/async/Task';
import { CancellationTokenSource, OperationCanceledError, type CancellationToken } from '@puzzl/core/lib/async/cancellation';
import { ChannelType } from '../../../../engine/sound/ChannelType';
import { MusicType } from '../../../../engine/sound/Music';
import { SoundKey } from '../../../../engine/sound/SoundKey';
import { ChatHistory } from '../../../chat/ChatHistory';
import { HtmlViewComponent } from '../../../jsx/HtmlView';
import { jsx } from '../../../jsx/jsx';
import { ChatRecipientType, type ChatMessage } from '../../../../network/chat/ChatMessage';
import { IrcConnection } from '../../../../network/IrcConnection';
import { reportProtocolIncident } from '../../../../network/ProtocolIncidentReporter';
import { MAX_LIST_SEARCH_COUNT } from '../../../../network/ladder/wladderConfig';
import { RPL_PARTY_INVITE } from '../../../../network/partyCodes';
import { WolError } from '../../../../network/WolError';
import { CompositeDisposable } from '../../../../util/disposable/CompositeDisposable';
import { isContentSafetyMode, isServerSystemNotice } from '../../../../util/contentSafety';
import { MainMenuRoute } from '../MainMenuRoute';
import { MainMenuScreen } from '../MainMenuScreen';
import { ScreenType } from '../ScreenType';
import { GameBrowser } from './component/GameBrowser';
import type { ChatDisplayMessage } from '../../../component/Chat';
import type { GameBrowserProps } from './component/GameBrowser';
import type { MainMenuJsxRenderer, MainMenuScreenController } from '../MainMenuScreenTypes';
import type {
  Connection,
  CustomGameBrowser,
  CustomGameEnterParams,
  CustomGameErrorHandler,
  CustomGameLadderService,
  CustomGameMapList,
  CustomGameServerRegions,
  CustomGameWolService,
  WolChannelEvent,
  WolChannelUsers,
} from './CustomGameScreenTypes';
import type { WolGameListEntry, WolUser } from '../../../../network/WolConnection';
import { dedupeLobbyUsers, lobbyUserKey, replaceLobbyUsers } from '../../../../network/lobbyUserList';
import type { PlayerProfile } from '../../../../network/ladder/PlayerProfile';
import type { MainMenuStrings } from '../MainMenuScreenTypes';

let __export_CustomGameScreen: typeof S;

class S extends MainMenuScreen<MainMenuScreenController> {
  readonly title: string;
  readonly musicType: (typeof MusicType)[keyof typeof MusicType];
  private readonly playerProfiles = new Map<string, PlayerProfile>();
  private readonly disposables = new CompositeDisposable();
  private readonly sortUsers: (users: WolUser[]) => WolUser[];
  private readonly handlePartyUpdate: (message: string) => void;
  private readonly onChannelJoinLeave: (event: WolChannelEvent) => void;
  private readonly onChannelUsers: (event: WolChannelUsers) => void;
  private readonly onChannelMessage: (message: ChatMessage) => void;
  private readonly onWolClose: () => void;
  private readonly onWolConLost: (error: unknown) => void;
  private gameBrowser: CustomGameBrowser | undefined;
  private channelCancelToken: CancellationToken | undefined;
  private channelName: string | undefined;
  private chatHistory!: InstanceType<typeof ChatHistory>;
  private games: WolGameListEntry[] = [];
  private messages: ChatDisplayMessage[] = [];
  private ranksUpdateTask: Task<void> | undefined;
  private refreshTimeoutId: ReturnType<typeof setInterval> | undefined;
  private selectedGame: WolGameListEntry | undefined;
  private users: WolUser[] = [];

  constructor(
    private readonly engineModHash: number,
    private readonly strings: MainMenuStrings,
    private readonly wolCon: Connection,
    private readonly wolService: CustomGameWolService,
    private readonly wladderService: CustomGameLadderService,
    private readonly jsxRenderer: MainMenuJsxRenderer,
    private readonly sound: { play(key: SoundKey, channel: ChannelType): void },
    private readonly serverRegions: CustomGameServerRegions,
    private readonly mapList: CustomGameMapList,
    private readonly errorHandler: CustomGameErrorHandler,
  ) {
    super();
    this.title = this.strings.get('GUI:CustomMatch');
    this.musicType = MusicType.NormalShuffle;
    this.sortUsers = (users) => dedupeLobbyUsers(users);
    this.handlePartyUpdate = (message) => {
      const values = message.split(' ');
      if (values[0] !== RPL_PARTY_INVITE) return;
      const user = values[1];
      if (user) this.wolCon.partyInviteUnavailable(user);
    };
    this.onChannelJoinLeave = (event) => {
      let channel = event.channel;
      const match = channel.match(/#Lob \d+ (\d)/i);
      if (match) {
        const [, region] = match.map(Number);
        channel = this.strings.get('TXT_LOB_' + (region + 1));
      }
      if (event.user.name === this.wolCon.getCurrentUser())
        this.addSystemMessage(this.strings.get(event.type === 'join' ? 'TXT_JOINED_S' : 'TXT_YOULEFT', channel));
      else if (event.channel === this.channelName) {
        const key = lobbyUserKey(event.user.name);
        const next = this.users.filter((user) => lobbyUserKey(user.name) !== key);
        if (event.type === 'join') next.push(event.user);
        replaceLobbyUsers(this.users, next);
        this.gameBrowser?.refresh();
      }
    };
    this.onChannelUsers = (event) => {
      if (event.channelName !== this.channelName) return;
      this.users = this.sortUsers(event.users);
      this.gameBrowser?.applyOptions((options) => {
        options.users = this.users;
      });
    };
    this.onChannelMessage = (message) => {
      if (isContentSafetyMode() && message.to.type !== ChatRecipientType.Whisper) {
        if (isServerSystemNotice(message, this.wolCon.getServerName())) this.addSystemMessage(message.text);
        return;
      }
      if (message.to.type === ChatRecipientType.Page || message.to.type === ChatRecipientType.Whisper)
        this.sound.play(SoundKey.IncomingMessage, ChannelType.Ui);
      const displayMessage: ChatDisplayMessage = {
        ...message,
        operator: this.users.find((user) => user.name === message.from)?.operator,
      };
      this.messages.push(displayMessage);
      this.gameBrowser?.refresh();
      if (message.to.type === ChatRecipientType.Whisper &&
        message.to.name !== this.wolCon.getServerName() &&
        message.from !== this.wolCon.getCurrentUser())
        this.chatHistory.lastWhisperFrom.value = message.from;
    };
    this.onWolClose = () => {
      clearInterval(this.refreshTimeoutId);
    };
    this.onWolConLost = (error) => {
      this.handleError(error, this.strings.get('TXT_YOURE_DISCON'));
    };
  }

  addSystemMessage(message: string): void {
    this.messages.push({ text: message });
    this.gameBrowser?.refresh();
  }

  async refreshGames(token?: CancellationToken): Promise<void> {
    if (!this.wolCon.isOpen()) {
      this.onWolClose();
      return;
    }
    if (!this.channelName || !this.wolCon.getCurrentUser()) return;
    let games: WolGameListEntry[];
    try {
      const channelType = this.wolService.getConfig().getClientChannelType();
      games = await this.wolCon.listGames(channelType, channelType);
      if (token?.isCancelled()) return;
    } catch (error) {
      if (error instanceof IrcConnection.SocketError || error instanceof IrcConnection.NoReplyError) return;
      throw error;
    }
    games.sort((first, second) => Number(first.resLocked) - Number(second.resLocked) || Number(first.passLocked) - Number(second.passLocked));
    this.games = games;
    if (this.selectedGame) this.onGameSelectionChange(games.find((game) => game.name === this.selectedGame!.name));
    this.gameBrowser?.applyOptions((options) => {
      options.games = games;
    });
    this.refreshPlayerRanks();
  }

  refreshPlayerRanks(): void {
    if (!this.wladderService.getUrl()) return;
    this.ranksUpdateTask?.cancel();
    const task = this.ranksUpdateTask = new Task<void>(async (token) => {
      const players = [...new Set([...this.users.map((user) => user.name), ...this.games.map((game) => game.hostName)])]
        .filter((name) => !this.playerProfiles.has(name));
      while (players.length) {
        const batch = players.splice(0, MAX_LIST_SEARCH_COUNT);
        const profiles = await this.wladderService.listSearch(batch, token);
        if (token.isCancelled()) return;
        for (const profile of profiles) this.playerProfiles.set(profile.name, profile);
      }
      this.gameBrowser?.refresh();
    });
    task.start().catch((error: unknown) => {
      if (!(error instanceof OperationCanceledError)) console.error(error);
    });
  }

  onGameSelectionChange(game: WolGameListEntry | undefined): void {
    this.selectedGame = game;
    this.refreshSidebarButtons();
  }

  gameIsFull(game: WolGameListEntry): boolean {
    return game.humanPlayers + game.aiPlayers === game.maxPlayers - (game.observable ? 1 : 0);
  }

  refreshSidebarButtons(): void {
    const game = this.selectedGame;
    const buttons = [
      {
        label: this.strings.get('GUI:CreateGame'),
        tooltip: this.strings.get('STT:LobbyButtonNew'),
        onClick: () => this.createGame(),
      },
      {
        label: this.strings.get('GUI:JoinGame'),
        tooltip: this.strings.get('STT:LobbyButtonJoin'),
        disabled: !game || this.gameIsFull(game) || !!game.resLocked,
        onClick: () => this.joinGame(game!),
      },
      {
        label: this.strings.get('GUI:Observe'),
        tooltip: this.strings.get('STT:LobbyButtonObserve'),
        disabled: !game || !game.observable || !!game.observers || !!game.resLocked,
        onClick: () => this.observeGame(game!),
      },
      ...(this.serverRegions.getSize() > 1 ? [{
        label: this.strings.get('GUI:ChangeServer'),
        tooltip: this.strings.get('STT:ChangeServer'),
        onClick: () => {
          this.wolService.closeWolConnection();
          this.controller?.goToScreen(ScreenType.Login, {
            clearCredentials: true,
            afterLogin: (messages: ChatDisplayMessage[]) => new MainMenuRoute(ScreenType.CustomGame, { messages }),
          });
        },
      }] : []),
      {
        label: this.strings.get('GUI:Back'),
        tooltip: this.strings.get('STT:LobbyButtonBack'),
        isBottom: true,
        onClick: () => {
          this.wolService.closeWolConnection();
          this.controller?.goToScreen(ScreenType.Home);
        },
      },
    ];
    this.controller!.setSidebarButtons(buttons);
  }

  initView(token: CancellationToken): void {
    const [view] = this.jsxRenderer.render(
      jsx(HtmlViewComponent, {
        innerRef: (browser: CustomGameBrowser) => {
          this.gameBrowser = browser;
        },
        component: GameBrowser,
        props: {
          strings: this.strings,
          messages: this.messages,
          chatHistory: this.chatHistory,
          channels: [this.channelName!],
          localUsername: this.wolCon.getCurrentUser()!,
          users: this.users,
          games: this.games,
          playerProfiles: this.playerProfiles,
          mapList: this.mapList,
          onSendMessage: (input: Parameters<GameBrowserProps['onSendMessage']>[0]) => {
            if (isContentSafetyMode() && input.recipient.type !== ChatRecipientType.Whisper) return;
            if (!input.value.length) {
              this.addSystemMessage(this.strings.get('TXT_ENTER_MESSAGE'));
              return;
            }
            if (!this.wolCon.isOpen()) return;
            this.wolCon.sendChatMessage(input.value, input.recipient);
            if (input.recipient.type === ChatRecipientType.Whisper)
              this.chatHistory.lastWhisperTo.value = input.recipient.name;
          },
          onRefreshClick: () => this.refreshGames(token),
          onSelectGame: (game: WolGameListEntry | undefined) => this.onGameSelectionChange(game),
          onDoubleClickGame: (game: WolGameListEntry) => {
            if (!this.gameIsFull(game) && !game.resLocked) this.joinGame(game);
          },
        },
      }),
    );
    this.controller!.setMainComponent(view);
    this.refreshSidebarButtons();
    this.controller!.showSidebarButtons();
  }

  async onEnter(params?: CustomGameEnterParams): Promise<void> {
    this.messages = params?.messages ?? [];
    this.chatHistory = new ChatHistory();
    this.controller!.toggleMainVideo(false);
    const source = new CancellationTokenSource();
    this.disposables.add(() => source.cancel());
    this.channelCancelToken = source.token;
    if (this.wolCon.getCurrentUser()) await this.loadChannel(source.token);
    else this.controller!.goToScreen(ScreenType.Login, {
      afterLogin: (messages: ChatDisplayMessage[]) => new MainMenuRoute(ScreenType.CustomGame, { messages }),
    });
  }

  async loadChannel(token: CancellationToken): Promise<void> {
    this.channelName = undefined;
    this.users = [];
    this.games = [];
    this.selectedGame = undefined;
    this.wolCon.onJoinChannel.subscribe(this.onChannelJoinLeave);
    this.wolCon.onLeaveChannel.subscribe(this.onChannelJoinLeave);
    this.wolCon.onChannelUsers.subscribe(this.onChannelUsers);
    this.wolCon.onChatMessage.subscribe(this.onChannelMessage);
    this.wolCon.onClose.subscribe(this.onWolClose);
    this.wolCon.onPartyUpdate.subscribe(this.handlePartyUpdate);
    this.wolService.onWolConnectionLost.subscribe(this.onWolConLost);
    try {
      const config = this.wolService.getConfig();
      const channel = `#Lob ${config.getClientChannelType()} 0`;
      this.channelName = channel;
      await this.wolCon.joinChannel(channel, config.getGlobalChannelPass());
      if (token.isCancelled()) return;
      this.playerProfiles.clear();
      this.initView(token);
      this.gameBrowser?.applyOptions((options) => {
        options.users = this.users;
      });
      void this.refreshGames(token);
      this.refreshTimeoutId = setInterval(() => void this.refreshGames(token), 5000);
    } catch (error) {
      let message = this.strings.get(
        IrcConnection.isConnectionUnavailableError(error) ? 'TS:ConnectFailed' : 'WOL:MatchBadParameters',
      );
      let isKnownChannelError = false;
      if (error instanceof WolError) {
        const key = new Map<WolError.Code, string>()
          .set(WolError.Code.NoSuchChannel, 'WOL:ChannelJoinFailure')
          .set(WolError.Code.BadChannelPass, 'TXT_BADPASS')
          .set(WolError.Code.ChannelFull, 'TXT_CHANNEL_FULL')
          .set(WolError.Code.BannedFromChannel, 'TXT_JOINBAN')
          .get(error.code);
        if (key) {
          message = this.strings.get(key);
          isKnownChannelError = true;
        }
      }
      if (!isKnownChannelError) {
        reportProtocolIncident(error, {
          eventType: 'queue_protocol_error',
          service: 'wol',
          stage: 'custom_game_lobby_join',
          diagnostics: this.wolCon.getProtocolDiagnostics(),
          ...(error instanceof WolError ? { applicationErrorCode: error.code } : {}),
          ...(this.channelName ? { context: { channel: this.channelName } } : {}),
        });
      }
      this.handleError(error, message);
    }
  }

  async onLeave(): Promise<void> {
    this.disposables.dispose();
    if (this.refreshTimeoutId) clearInterval(this.refreshTimeoutId);
    if (this.ranksUpdateTask) {
      this.ranksUpdateTask.cancel();
      this.ranksUpdateTask = undefined;
    }
    if (this.wolCon.isOpen() && this.channelName) this.wolCon.leaveChannel(this.channelName);
    this.wolCon.onJoinChannel.unsubscribe(this.onChannelJoinLeave);
    this.wolCon.onLeaveChannel.unsubscribe(this.onChannelJoinLeave);
    this.wolCon.onChannelUsers.unsubscribe(this.onChannelUsers);
    this.wolCon.onChatMessage.unsubscribe(this.onChannelMessage);
    this.wolCon.onClose.unsubscribe(this.onWolClose);
    this.wolCon.onPartyUpdate.unsubscribe(this.handlePartyUpdate);
    this.wolService.onWolConnectionLost.unsubscribe(this.onWolConLost);
    await this.controller!.hideSidebarButtons();
    this.channelName = undefined;
    this.gameBrowser = undefined;
    this.messages = [];
    this.users = [];
    this.playerProfiles.clear();
    this.games = [];
    this.selectedGame = undefined;
  }

  async onStack(): Promise<void> {
    this.gameBrowser = undefined;
    await this.controller!.hideSidebarButtons();
  }

  onUnstack(): void {
    if (this.wolCon.isOpen() && this.channelName && this.channelCancelToken) this.initView(this.channelCancelToken);
    else this.onWolClose();
  }

  async createGame(): Promise<void> {
    this.controller!.goToScreen(ScreenType.Lobby, { create: true });
  }

  async joinGame(game: WolGameListEntry): Promise<void> {
    this.joinRoom(game, false);
  }

  observeGame(game: WolGameListEntry): void {
    this.joinRoom(game, true);
  }

  joinRoom(game: WolGameListEntry, observe: boolean): void {
    if (game.modHash === this.engineModHash)
      this.controller!.goToScreen(ScreenType.Lobby, { game, observe });
    else if (game.modHash !== undefined)
      this.addSystemMessage(this.strings.get('TXT_MISMATCH'));
  }

  handleError(error: unknown, message: string): void {
    this.errorHandler.handle(error, message, () => {
      this.wolService.closeWolConnection();
      this.controller?.goToScreen(ScreenType.Home);
    });
    clearInterval(this.refreshTimeoutId);
  }
}

__export_CustomGameScreen = S;
export { __export_CustomGameScreen as CustomGameScreen };
