import { isRaceGameModeId } from '../../../../game/race/RaceMode';
import type { CancellationToken } from '@puzzl/core/lib/async/cancellation';
import type { Task } from '@puzzl/core/lib/async/Task';
import type { ChatDisplayMessage } from '../../../component/Chat';
import type { GuiJsxRenderer, GuiScene } from '../../../GuiSceneTypes';
import type { HtmlReactElement } from '../../../HtmlReactElement';
import type { MainMenuScreenController, MainMenuSidebarButton, MainMenuStrings } from '../MainMenuScreenTypes';
import { officialMapRedirectMessage, pickOfficialMapRedirect } from '../../../../data/OfficialMapRedirect';
import { isSpecialMissionGameModeId } from '../../../../game/scenario/SpecialMission';
import { getSafeMapTitle, isContentSafetyMode, isServerSystemNotice } from '../../../../util/contentSafety';
import { formatDisplayNickname } from '../../../../util/nicknameCodec';
import { applySpecialMissionRoom, describeSpecialMissionRoom } from './specialMissionRoom';
import { Engine } from '../../../../engine/Engine';
import type { MapSelScreenResult } from '../mapSel/MapSelScreen';
import type { CreateGameBoxProps } from './component/CreateGameBox';
import type { PasswordBoxProps } from './component/PasswordBox';
import type { LobbyFormProps, LobbyMpDialogSettings, SlotOccupation } from './component/viewmodel/lobby';
import type { ModMeta } from '../modSel/ModMeta';
import type { VirtualFile } from '../../../../data/vfs/VirtualFile';
import type { AiDifficulty } from '../../../../game/gameopts/GameOpts';
import type { GameModeEntry } from '../../../../game/ini/GameModes';
import type { ChatMessage } from '../../../../network/chat/ChatMessage';
import { IrcConnection } from '../../../../network/IrcConnection';
import type { GameOptions } from '../../../../network/gameopt/Parser';
import type { PingInfo } from '../../../../network/gameopt/PingInfo';
import type { MutableSlotInfo, SlotInfo } from '../../../../network/gameopt/SlotInfo';
import type {
  WolChannelEvent,
  WolConnection,
  WolGameListEntry,
  WolGameOpt,
  WolGameServer,
  WolGameStart,
  WolHasMapStatus,
  WolUser,
} from '../../../../network/WolConnection';
import { reportProtocolIncident } from '../../../../network/ProtocolIncidentReporter';
import { GservConnection } from '../../../../network/GservConnection';
import { AppLogger } from '../../../../util/Logger';
import * as __dep0 from '@puzzl/core/lib/async/Task';
import * as __dep1 from '../../../../network/WolConnection';
import * as __dep2 from '../../../../network/WolError';
import * as __dep3 from '../../../../network/gameopt/SlotInfo';
import * as __dep4 from '../../../../game/gameopts/GameOpts';
import * as __dep5 from '../../../../game/gameopts/constants';
import * as __dep6 from './component/LobbyForm';
import * as __dep7 from './component/viewmodel/lobby';
import * as __dep8 from './component/PasswordBox';
import * as __dep9 from './component/CreateGameBox';
import * as __dep10 from '../ScreenType';
import * as __dep11 from '../../../../util/disposable/CompositeDisposable';
import * as __dep12 from '../../../jsx/jsx';
import * as __dep13 from '../../../jsx/HtmlView';
import * as __dep14 from '../../../../engine/ResourceLoader';
import * as __dep15 from '@puzzl/core/lib/async/cancellation';
import * as __dep16 from './MapPreviewRenderer';
import * as __dep17 from '../../../../util/array';
import * as __dep18 from '../../../../engine/sound/SoundKey';
import * as __dep19 from '../../../../engine/sound/ChannelType';
import * as __dep20 from '../../../../LocalPrefs';
import * as __dep21 from './PreferredHostOpts';
import * as __dep22 from '../../../../util/typeGuard';
import * as __dep23 from '../../../../game/gameopts/GameOptSanitizer';
import * as __dep24 from '../MainMenuScreen';
import * as __dep25 from '../../../../data/MapFile';
import * as __dep26 from '../../../../engine/MapDigest';
import * as __dep27 from '../../../../network/gservConfig';
import * as __dep28 from '../../../../network/WolConfig';
import * as __dep29 from '../MainMenuRoute';
import * as __dep30 from '@puzzl/core/lib/async/sleep';
import * as __dep31 from '../../../../network/chat/ChatMessage';
import * as __dep32 from '../../../chat/ChatHistory';
import * as __dep33 from '../../../../util/time';
import * as __dep34 from '../../../../network/partyCodes';
let __export_LobbyScreen;
var w: typeof __dep0,
  E: typeof __dep1,
  u: typeof __dep2,
  C: typeof __dep3,
  i: typeof __dep4,
  d: typeof __dep5,
  r: typeof __dep6,
  c: typeof __dep7,
  s: typeof __dep8,
  a: typeof __dep9,
  x: typeof __dep10,
  O: typeof __dep11,
  n: typeof __dep12,
  o: typeof __dep13,
  h: typeof __dep14,
  A: typeof __dep15,
  l: typeof __dep16,
  g: typeof __dep17,
  M: typeof __dep18,
  R: typeof __dep19,
  p: typeof __dep20,
  m: typeof __dep21,
  P: typeof __dep22,
  f: typeof __dep23,
  y: typeof __dep24,
  T: typeof __dep25,
  v: typeof __dep26,
  b: typeof __dep27,
  S: typeof __dep28,
  I: typeof __dep29,
  k: typeof __dep30,
  B: typeof __dep31,
  N: typeof __dep32,
  j: typeof __dep33,
  L: typeof __dep34;
let D;

type LobbyErrorHandler = InstanceType<typeof import('../../../../ErrorHandler').ErrorHandler>;
type LobbyMessageBoxApi = InstanceType<typeof import('../../../component/MessageBoxApi').MessageBoxApi>;
type LobbyRootController = InstanceType<typeof import('../../RootController').RootController>;
type LobbyWolService = InstanceType<typeof import('../../../../network/WolService').WolService>;
type LobbyLadderService = InstanceType<typeof import('../../../../network/ladder/WLadderService').WLadderService>;
type LobbyMapTransferService = InstanceType<typeof import('../../../../network/MapTransferService').MapTransferService>;
type LobbyGservConnection = InstanceType<typeof import('../../../../network/GservConnection').GservConnection>;
type LobbyRules = InstanceType<typeof import('../../../../game/rules/Rules').Rules>;
type LobbyGameOptionParser = InstanceType<typeof import('../../../../network/gameopt/Parser').Parser>;
type LobbyGameOptionSerializer = InstanceType<typeof import('../../../../network/gameopt/Serializer').Serializer>;
type LobbyMapFileLoader = InstanceType<typeof import('../../game/MapFileLoader').MapFileLoader>;
type LobbyMapList = InstanceType<typeof import('../../../../engine/MapList').MapList>;
type LobbyGameModes = InstanceType<typeof import('../../../../game/ini/GameModes').GameModes>;
type LobbySound = InstanceType<typeof import('../../../../engine/sound/Sound').Sound>;
type LobbyLocalPrefs = InstanceType<typeof import('../../../../LocalPrefs').LocalPrefs>;
type LobbyPreferredHostOpts = InstanceType<typeof import('./PreferredHostOpts').PreferredHostOpts>;
type LobbyMapSelection = Omit<MapSelScreenResult, 'changedMapFile' | 'gameMode' | 'mapName'> & {
  changedMapFile: VirtualFile | undefined;
  gameMode: GameModeEntry;
  mapName: string;
};
type LobbyCreateGameOptions = {
  roomDesc: string;
  observe: boolean;
  pass?: string;
  tournament: boolean;
};
type LobbyScreenParams = { create: true } | { create?: false; game: WolGameListEntry; observe: boolean };

function isSameLobbyMap(previous: GameOptions | undefined, current: GameOptions): boolean {
  return previous !== undefined &&
    previous.mapName === current.mapName &&
    previous.mapDigest === current.mapDigest &&
    previous.mapSizeBytes === current.mapSizeBytes &&
    previous.mapOfficial === current.mapOfficial;
}

/** Host-only room with no human guests: close after a random wait in this inclusive range. */
const HOST_IDLE_CLOSE_MIN_MS = 2 * 60 * 1000;
const HOST_IDLE_CLOSE_MAX_MS = 10 * 60 * 1000;
const LobbyHtmlView = __dep13.HtmlViewComponent;
const LobbyDecorate = __decorate as (
  decorators: unknown[],
  target: object,
  propertyKey: string,
  descriptor: PropertyDescriptor | null,
) => void;
(function (e) {
  w = e;
})(__dep0);
(function (e) {
  E = e;
})(__dep1);
(function (e) {
  u = e;
})(__dep2);
(function (e) {
  C = e;
})(__dep3);
(function (e) {
  i = e;
})(__dep4);
(function (e) {
  d = e;
})(__dep5);
(function (e) {
  r = e;
})(__dep6);
(function (e) {
  c = e;
})(__dep7);
(function (e) {
  s = e;
})(__dep8);
(function (e) {
  a = e;
})(__dep9);
(function (e) {
  x = e;
})(__dep10);
(function (e) {
  O = e;
})(__dep11);
(function (e) {
  n = e;
})(__dep12);
(function (e) {
  o = e;
})(__dep13);
(function (e) {
  h = e;
})(__dep14);
(function (e) {
  A = e;
})(__dep15);
(function (e) {
  l = e;
})(__dep16);
(function (e) {
  g = e;
})(__dep17);
(function (e) {
  M = e;
})(__dep18);
(function (e) {
  R = e;
})(__dep19);
(function (e) {
  p = e;
})(__dep20);
(function (e) {
  m = e;
})(__dep21);
(function (e) {
  P = e;
})(__dep22);
(function (e) {
  f = e;
})(__dep23);
(function (e) {
  y = e;
})(__dep24);
(function (e) {
  T = e;
})(__dep25);
(function (e) {
  v = e;
})(__dep26);
(function (e) {
  b = e;
})(__dep27);
(function (e) {
  S = e;
})(__dep28);
(function (e) {
  I = e;
})(__dep29);
(function (e) {
  k = e;
})(__dep30);
(function (e) {
  B = e;
})(__dep31);
(function (e) {
  N = e;
})(__dep32);
(function (e) {
  j = e;
})(__dep33);
(function (e) {
  L = e;
})(__dep34);
((D = class extends y.MainMenuScreen<MainMenuScreenController> {
    declare title: string;
    declare botsEnabled: boolean;
    declare engineModHash: number;
    declare activeModMeta: ModMeta | undefined;
    declare rootController: LobbyRootController;
    declare errorHandler: LobbyErrorHandler;
    declare messageBoxApi: LobbyMessageBoxApi;
    declare strings: MainMenuStrings;
    declare uiScene: GuiScene;
    declare wolCon: WolConnection;
    declare wolService: LobbyWolService;
    declare wladderService: LobbyLadderService;
    declare mapTransferService: LobbyMapTransferService;
    declare gservCon: LobbyGservConnection;
    declare rules: LobbyRules;
    declare gameOptParser: LobbyGameOptionParser;
    declare gameOptSerializer: LobbyGameOptionSerializer;
    declare jsxRenderer: GuiJsxRenderer;
    declare mapFileLoader: LobbyMapFileLoader;
    declare mapList: LobbyMapList;
    declare gameModes: LobbyGameModes;
    declare sound: LobbySound;
    declare localPrefs: LobbyLocalPrefs;
    declare messages: ChatDisplayMessage[];
    declare pendingOfficialMapRedirectMessage: string | undefined;
    declare specialMissionLock: boolean;
    declare specialMissionBriefing: string | undefined;
    declare playerReadyStatus: Map<string, boolean>;
    declare playerHasMapStatus: Map<string, WolHasMapStatus>;
    declare playerProfiles: Map<string, import('../../../../network/ladder/PlayerProfile').PlayerProfile>;
    declare gservCandidates: Map<string, WolGameServer>;
    declare disposables: InstanceType<typeof __dep11.CompositeDisposable>;
    declare playerPings: PingInfo[] | undefined;
    declare gameChannelName: string | undefined;
    declare hostMode: boolean;
    declare hostPlayerName: string | undefined;
    declare hostIsFreshAccount: boolean | undefined;
    declare hostRoomDesc: string;
    declare isTournament: boolean;
    declare hostPrivateGame: boolean;
    declare observerSlotIndex: number;
    declare gameOpts: GameOptions | undefined;
    declare frozenGameOpts: GameOptions | undefined;
    declare slotsInfo: SlotInfo[] | undefined;
    declare currentMapFile: VirtualFile | undefined;
    declare preferredHostOpts: LobbyPreferredHostOpts | undefined;
    declare formModel: LobbyFormProps;
    declare lobbyForm: HtmlReactElement<LobbyFormProps> | undefined;
    declare passBox: HtmlReactElement<PasswordBoxProps> | undefined;
    declare createGameBox: HtmlReactElement<CreateGameBoxProps> | undefined;
    declare currentGameServer: WolGameServer | undefined;
    declare acceptButtonFlashing: boolean;
    declare chatHistory: InstanceType<typeof __dep32.ChatHistory>;
    declare pingsUpdateTask: Task<void> | undefined;
    declare ranksUpdateTask: Task<void> | undefined;
    declare gservPingUpdateTask: Task<void> | undefined;
    declare mapLoadTask: Task<void> | undefined;
    declare hostOptsIntervalId: ReturnType<typeof setInterval> | undefined;
    declare gservPingIntervalId: ReturnType<typeof setInterval> | undefined;
    declare hostIdleCloseTimeoutId: ReturnType<typeof setTimeout> | undefined;
    declare updatePings: () => void;
    declare updateRanks: () => void;
    declare handlePartyUpdate: (message: string) => void;
    declare onChannelLeave: (event: WolChannelEvent) => void;
    declare onChannelJoin: (event: WolChannelEvent) => void;
    declare onChannelMessage: (message: ChatMessage) => void;
    declare handleGameStart: (event: WolGameStart) => Promise<void>;
    declare handleGameServer: (event: WolGameServer) => void;
    declare handleGameOpt: (event: WolGameOpt) => void;
    declare clearGameChannelActivity: () => void;
    declare onWolClose: () => void;
    declare onWolConLost: (event: CloseEvent) => void;

    constructor(
      e: boolean,
      t: number,
      i: ModMeta | undefined,
      r: LobbyRootController,
      s: LobbyErrorHandler,
      a: LobbyMessageBoxApi,
      n: MainMenuStrings,
      o: GuiScene,
      l: WolConnection,
      c: LobbyWolService,
      h: LobbyLadderService,
      u: LobbyMapTransferService,
      d: LobbyGservConnection,
      g: LobbyRules,
      p: LobbyGameOptionParser,
      m: LobbyGameOptionSerializer,
      f: GuiJsxRenderer,
      y: LobbyMapFileLoader,
      T: LobbyMapList,
      v: LobbyGameModes,
      b: LobbySound,
      S: LobbyLocalPrefs,
    ) {
      (super(),
        (this.botsEnabled = e),
        (this.engineModHash = t),
        (this.activeModMeta = i),
        (this.rootController = r),
        (this.errorHandler = s),
        (this.messageBoxApi = a),
        (this.strings = n),
        (this.uiScene = o),
        (this.wolCon = l),
        (this.wolService = c),
        (this.wladderService = h),
        (this.mapTransferService = u),
        (this.gservCon = d),
        (this.rules = g),
        (this.gameOptParser = p),
        (this.gameOptSerializer = m),
        (this.jsxRenderer = f),
        (this.mapFileLoader = y),
        (this.mapList = T),
        (this.gameModes = v),
        (this.sound = b),
        (this.localPrefs = S),
        (this.messages = []),
        (this.pendingOfficialMapRedirectMessage = undefined),
        (this.specialMissionLock = !1),
        (this.specialMissionBriefing = undefined),
        (this.playerReadyStatus = new Map()),
        (this.playerHasMapStatus = new Map()),
        (this.acceptButtonFlashing = !1),
        (this.playerProfiles = new Map()),
        (this.gservCandidates = new Map()),
        (this.disposables = new O.CompositeDisposable()),
        (this.updatePings = () => {
          if (this.wolCon.isOpen()) {
            if (this.gameChannelName && this.wolCon.isInChannel(this.gameChannelName)) {
              const gameChannelName = this.gameChannelName;
              this.pingsUpdateTask?.cancel();
              let e = (this.pingsUpdateTask = new w.Task(async (e) => {
                var t = await this.wolCon.listUsers(gameChannelName);
                if (!e.isCancelled()) {
                  for (var i of t) this.updatePlayerPing(i.name, i.ping);
                  this.sendPingData();
                }
              }));
              e.start().catch((e) => {
                e instanceof A.OperationCanceledError || console.error(e);
              });
            }
          } else this.onWolClose();
        }),
        (this.updateRanks = () => {
          const slotsInfo = this.slotsInfo;
          if (this.wladderService.getUrl() && slotsInfo) {
            this.ranksUpdateTask?.cancel();
            let e = (this.ranksUpdateTask = new w.Task(async (e) => {
              await k.sleep(5e3, e);
              const playerNames = slotsInfo
                  .map((e) => (e.type === C.SlotType.Player ? e.name : void 0))
                  .filter(P.isNotNullOrUndefined);
              const profiles = await this.wladderService.listSearch(playerNames, e);
              if (!e.isCancelled()) {
                for (const profile of profiles) this.playerProfiles.set(profile.name, profile);
                this.updateFormModel();
              }
            }));
            e.start().catch((e) => {
              e instanceof A.OperationCanceledError || console.error(e);
            });
          }
        }),
        (this.handlePartyUpdate = (e) => {
          const [code, inviter] = e.split(' ');
          code !== L.RPL_PARTY_INVITE || (inviter && this.wolCon.partyInviteUnavailable(inviter));
        }),
        (this.clearGameChannelActivity = () => {
          (this.hostOptsIntervalId && clearInterval(this.hostOptsIntervalId),
            (this.hostOptsIntervalId = void 0),
            this.gservPingIntervalId && clearInterval(this.gservPingIntervalId),
            (this.gservPingIntervalId = void 0),
            this.clearHostIdleCloseTimer(),
            this.pingsUpdateTask?.cancel(),
            (this.pingsUpdateTask = void 0),
            this.gservPingUpdateTask?.cancel(),
            (this.gservPingUpdateTask = void 0));
        }),
        (this.onChannelLeave = (e) => {
          if (e.channel === this.gameChannelName) {
            if (e.user.name === this.wolCon.getCurrentUser()) {
              return (
                this.clearGameChannelActivity(),
                (this.gameChannelName = void 0),
                void this.controller?.goToScreen(x.ScreenType.CustomGame, {})
              );
            }
            this.hostMode
              ? this.handlePlayerJoinLeave(e)
              : e.user.name === this.hostPlayerName && this.controller?.goToScreen(x.ScreenType.CustomGame, {});
          }
        }),
        (this.onChannelJoin = (e) => {
          this.wolCon.isOpen() &&
            this.gameChannelName &&
            e.user.name !== this.wolCon.getCurrentUser() &&
            (this.sound.play('join' === e.type ? M.SoundKey.PlayerJoined : M.SoundKey.PlayerLeft, R.ChannelType.Ui),
            'join' === e.type && this.updatePlayerPing(e.user.name, e.user.ping),
            this.hostMode ? this.handlePlayerJoinLeave(e) : this.wolCon.sendPlayerReady(!1),
            this.playerProfiles.has(e.user.name) || this.updateRanks());
        }),
        (this.onChannelMessage = (e) => {
          if (isContentSafetyMode() && e.to.type !== B.ChatRecipientType.Whisper) {
            if (isServerSystemNotice(e, this.wolCon.getServerName())) this.addSystemMessage(e.text);
            return;
          }
          (this.lobbyForm &&
            ((e.to.type !== B.ChatRecipientType.Page && e.to.type !== B.ChatRecipientType.Whisper) ||
              this.sound.play(M.SoundKey.IncomingMessage, R.ChannelType.Ui),
            this.messages.push(e),
            this.lobbyForm.refresh()),
            e.to.type === B.ChatRecipientType.Whisper &&
              e.to.name !== this.wolCon.getServerName() &&
              e.from !== this.wolCon.getCurrentUser() &&
              (this.chatHistory.lastWhisperFrom.value = e.from));
        }),
        (this.handleGameStart = async (e) => {
          var t,
            i,
            r = this.wolCon.getCurrentUser()!,
            s = new I.MainMenuRoute<typeof x.ScreenType.Login, { afterLogin(messages: ChatDisplayMessage[]): unknown }>(
              x.ScreenType.Login,
              {
                afterLogin: (e: ChatDisplayMessage[]) =>
                  new I.MainMenuRoute<typeof x.ScreenType.CustomGame, { messages: ChatDisplayMessage[] }>(x.ScreenType.CustomGame, {
                  messages: e,
                }),
              },
            );
          this.lobbyForm || (await this.controller?.popScreen());
          this.hostMode
            ? ((t = this.frozenGameOpts ?? this.gameOpts),
              (i = [...this.playerHasMapStatus.values()].includes(E.WolHasMapStatus.MapTransfer)),
              this.rootController.createGame(
                e.gameId,
                e.timestamp,
                e.gservUrl,
                r,
                t!,
                !1,
                this.isTournament,
                i,
                this.hostPrivateGame,
                s,
              ))
            : ((i = this.playerHasMapStatus.get(r) === E.WolHasMapStatus.MapTransfer),
              this.rootController.joinGame(e.gameId, e.timestamp, e.gservUrl, r, this.isTournament, i, s));
        }),
        (this.handleGameServer = (e) => {
          var t = this.currentGameServer?.id !== e.id;
          (this.gservCandidates.set(e.id, e),
            (this.currentGameServer = e),
            (this.formModel.selectedGameServer = e.displayName || e.id),
            t && (this.playerPings!.length = 0),
            this.lobbyForm?.refresh(),
            this.hostMode && this.updatePings(),
            this.updateGservPing());
        }),
        (this.handleGameOpt = (e) => {
          if (e.target.startsWith('#') && e.target !== this.gameChannelName) return;
          let t = e.opt,
            i = t[0];
          if (this.hostMode) {
            if (e.user !== this.hostPlayerName)
              if ('A' === i) this.handleGameOptReady(e.user, t[1]);
              else if ('R' === i) this.handlePlayerOptsChange(e.user, t);
              else {
                if ('K' !== i) throw new Error('Unknown GAMEOPT string ' + t);
                this.handleGameOptHasMap(e.user, t[1]);
              }
          } else if ('L' === i)
            (this.handleGameOptSlots(t),
              this.slotsInfo!.some((e) => e.type === C.SlotType.Player && !this.playerProfiles.has(e.name)) &&
                this.updateRanks());
          else if ('P' === i) this.handleGameOptPing(t.slice(1));
          else if ('O' === i) this.handleGameOptObserver(t[1]);
          else if ('A' === i) this.handleGameOptReady(e.user, t[1]);
          else if ('K' === i) this.handleGameOptHasMap(e.user, t[1]);
          else {
            if ('R' === i) return;
            if ('G' === i)
              return void (
                this.playerReadyStatus.get(this.wolCon.getCurrentUser()!) ||
                (this.addSystemMessage(this.strings.get('GUI:HostGameStartJoiner')),
                (this.acceptButtonFlashing = !0),
                this.refreshSidebarButtons())
              );
            if (!i.match(/^-|\d+/)) throw new Error('Unknown GAMEOPT string ' + t);
            this.handleGameOptOptions(t);
          }
          this.updateFormModel();
        }),
        (this.onWolClose = () => {
          this.clearGameChannelActivity();
        }),
        (this.onWolConLost = (e) => {
          this.errorHandler.handle(e, this.strings.get('TXT_YOURE_DISCON'), () => {
            this.controller?.goToScreen(x.ScreenType.Home);
          });
        }));
    }
    async onEnter(t: LobbyScreenParams) {
      if (this.wolCon.getCurrentUser()) {
        const cancellation = new A.CancellationTokenSource();
        const cancelToken = cancellation.token;
        this.disposables.add(() => cancellation.cancel());
        this.gameChannelName = void 0;
        this.lobbyForm = void 0;
        this.chatHistory = new N.ChatHistory();
        this.playerPings = [];
        this.initFormModel();
        this.wolCon.onGameOpt.subscribe(this.handleGameOpt);
        this.wolCon.onGameStart.subscribe(this.handleGameStart);
        this.wolCon.onGameServer.subscribe(this.handleGameServer);
        this.wolCon.onLeaveChannel.subscribe(this.onChannelLeave);
        this.wolCon.onJoinChannel.subscribe(this.onChannelJoin);
        this.wolCon.onChatMessage.subscribe(this.onChannelMessage);
        this.wolCon.onClose.subscribe(this.onWolClose);
        this.wolCon.onPartyUpdate.subscribe(this.handlePartyUpdate);
        this.wolService.onWolConnectionLost.subscribe(this.onWolConLost);
        if (t.create === !0) {
          this.hostMode = !0;
          this.title = this.strings.get('GUI:HostScreen');
          void this.createGame(cancelToken);
        } else {
          this.hostMode = !1;
          this.title = this.strings.get('GUI:JoinScreen');
          void this.joinGame(t.game, t.observe, void 0, cancelToken);
        }
      } else
        this.messageBoxApi.show(this.strings.get('TXT_YOURE_DISCON'), this.strings.get('GUI:Ok'), () => {
          this.controller?.goToScreen(x.ScreenType.Home);
        });
    }
    async joinGame(t: WolGameListEntry, i: boolean, e: string | undefined, r: CancellationToken) {
      if (e || !t.passLocked) {
        var s = t.name;
        try {
          const hostPlayerPromise = this.waitForHostPlayer(s, r).catch((error): WolUser | undefined => {
            if (error instanceof A.OperationCanceledError) return undefined;
            throw error;
          });
          if ((await this.wolCon.joinGame(s, e, i), r.isCancelled())) return;
          this.gameChannelName = s;
          this.gservCandidates.clear();
          var n,
            o,
            l,
            c = await hostPlayerPromise;
          if (r?.isCancelled() || c === undefined) return;
          ((this.hostPlayerName = c.name),
            (this.hostIsFreshAccount = c.fresh),
            (this.isTournament = t.tournament),
            (this.formModel.channels = [this.gameChannelName]),
            i
              ? this.sendPlayerInfo(d.OBS_COUNTRY_ID, d.RANDOM_COLOR_ID, d.RANDOM_START_POS, d.NO_TEAM_ID)
              : ((n = this.localPrefs.getItem(p.StorageKey.LastPlayerCountry)),
                (o = this.localPrefs.getItem(p.StorageKey.LastPlayerColor)),
                (l =
                  void 0 !== n && Number(n) < this.getAvailablePlayerCountries().length
                    ? Number(n)
                    : d.RANDOM_COUNTRY_ID),
                (h =
                  void 0 !== o &&
                  Number(o) < this.getAvailablePlayerColors().length &&
                  this.getSelectablePlayerColors().includes(this.getColorNameById(Number(o)))
                    ? Number(o)
                    : d.RANDOM_COLOR_ID),
                (l === d.RANDOM_COUNTRY_ID && h === d.RANDOM_COLOR_ID) ||
                  this.sendPlayerInfo(l, h, d.RANDOM_START_POS, d.NO_TEAM_ID)),
            (this.observerSlotIndex = 8));
        } catch (t) {
          if (t instanceof u.WolError) {
            let e = new Map()
              .set(u.WolError.Code.BadChannelPass, 'TXT_BADPASS')
              .set(u.WolError.Code.GameHasClosed, 'TXT_GAME_CLOSED')
              .set(u.WolError.Code.RoomSessionConflict, 'WOL:GameAlreadyStarted')
              .set(u.WolError.Code.ChannelFull, 'TXT_CHANNEL_FULL')
              .set(u.WolError.Code.BannedFromChannel, 'TXT_JOINBAN');
            var h = e.get(t.code);
            if (h)
              return void this.messageBoxApi.show(this.strings.get(h), this.strings.get('GUI:Ok'), () => {
                this.controller?.goToScreen(x.ScreenType.CustomGame, {});
              });
          } else if (t instanceof A.OperationCanceledError) return;
          reportProtocolIncident(t, {
            eventType: 'queue_protocol_error',
            service: 'wol',
            stage: 'game_channel_join',
            diagnostics: this.wolCon.getProtocolDiagnostics(),
            ...(t instanceof u.WolError ? { applicationErrorCode: t.code } : {}),
            ...(this.gameChannelName ? { context: { channel: this.gameChannelName } } : {}),
          });
          return void this.handleError(
            t,
            this.strings.get(IrcConnection.isConnectionUnavailableError(t) ? 'TS:ConnectFailed' : 'WOL:MatchBadParameters'),
          );
        }
        (this.controller!.toggleSidebarPreview(!0), this.initView());
      } else
        this.showPasswordBox(
          (e) => {
            this.joinGame(t, i, e, r);
          },
          () => {
            this.controller?.goToScreen(x.ScreenType.CustomGame, {});
          },
        );
    }
    waitForHostPlayer(a: string, e: CancellationToken): Promise<WolUser> {
      return new Promise((i, r) => {
        let s = (e: import('../../../../network/WolConnection').WolChannelUsers) => {
          var t;
          e.channelName === a &&
            (this.wolCon.onChannelUsers.unsubscribe(s),
            (t = e.users.find((e) => e.operator)) ? i(t) : r(new Error('Host player not found')));
        };
        (this.wolCon.onChannelUsers.subscribe(s),
          e.register(() => {
            (this.wolCon.onChannelUsers.unsubscribe(s), r(new A.OperationCanceledError(e)));
          }));
      });
    }
    async createGame(r: CancellationToken, e?: LobbyCreateGameOptions) {
      if (e) {
        try {
          var { roomDesc: t, tournament: i, observe: s, pass: a } = e,
            n = this.wolCon.makeGameChannelName(),
            o = this.waitForHostPlayer(n, r).catch((error): WolUser | undefined => {
              if (error instanceof A.OperationCanceledError) return undefined;
              throw error;
            });
          if (
            (await this.wolCon.createGame(n, 1, 9, this.wolService.getConfig().getClientChannelType(), i, a),
            r?.isCancelled())
          )
            return;
          this.gameChannelName = n;
          this.gservCandidates.clear();
          var l = await o;
          if (r?.isCancelled() || l === undefined) return;
          if (
            ((this.hostPlayerName = this.wolCon.getCurrentUser()),
            (this.hostIsFreshAccount = l.fresh),
            (this.hostRoomDesc = t),
            (this.isTournament = i),
            (this.hostPrivateGame = !!a),
            (this.observerSlotIndex = s ? 0 : 8),
            (this.formModel.lobbyType = c.LobbyType.MultiplayerHost),
            (this.formModel.activeSlotIndex = s ? -1 : 0),
            (this.formModel.channels = [this.gameChannelName]),
            await this.initHostOptions(s, r),
            r?.isCancelled())
          )
            return;
          (this.updateMapPreview(this.currentMapFile),
            this.updateFormModel(),
            this.updatePings(),
            this.updateRanks(),
            this.sendGameOpts(),
            this.sendModeMaxSlots(),
            (this.hostOptsIntervalId = setInterval(() => {
              this.wolCon.isOpen() && this.gameChannelName && (this.sendGameOpts(), this.updatePings());
            }, 5e3)));
        } catch (e) {
          if (e instanceof u.WolError && e.code === u.WolError.Code.RoomSessionConflict)
            return void this.messageBoxApi.show(this.strings.get('WOL:GameAlreadyStarted'), this.strings.get('GUI:Ok'), () => {
              this.controller?.goToScreen(x.ScreenType.CustomGame, {});
            });
          if (!(e instanceof h.DownloadError)) {
            reportProtocolIncident(e, {
              eventType: 'queue_protocol_error',
              service: 'wol',
              stage: 'game_channel_create',
              diagnostics: this.wolCon.getProtocolDiagnostics(),
              ...(e instanceof u.WolError ? { applicationErrorCode: e.code } : {}),
              ...(this.gameChannelName ? { context: { channel: this.gameChannelName } } : {}),
            });
          }
          return void this.handleError(
            e,
            e instanceof h.DownloadError
              ? this.strings.get('TXT_DOWNLOAD_FAILED')
              : this.strings.get(IrcConnection.isConnectionUnavailableError(e) ? 'TS:ConnectFailed' : 'WOL:MatchBadParameters'),
          );
        }
        (this.controller!.toggleSidebarPreview(!0), this.initView(), this.scheduleHostIdleCloseTimer());
      } else
        this.showCreateGameBox(
          (e, t, i) => {
            this.createGame(r, {
              roomDesc: e,
              observe: i,
              pass: t,
              tournament: !1,
            });
          },
          () => {
            this.controller?.goToScreen(x.ScreenType.CustomGame, {});
          },
        );
    }
    isHostSoloWithOptionalAi(): boolean {
      return (
        !!this.hostMode &&
        !!this.slotsInfo &&
        this.slotsInfo.filter((slot) => slot.type === C.SlotType.Player).length === 1
      );
    }
    clearHostIdleCloseTimer(): void {
      if (this.hostIdleCloseTimeoutId !== undefined) {
        clearTimeout(this.hostIdleCloseTimeoutId);
        this.hostIdleCloseTimeoutId = undefined;
      }
    }
    scheduleHostIdleCloseTimer(): void {
      this.clearHostIdleCloseTimer();
      if (!this.isHostSoloWithOptionalAi() || !this.gameChannelName) return;
      const delayMs =
        HOST_IDLE_CLOSE_MIN_MS +
        Math.floor(Math.random() * (HOST_IDLE_CLOSE_MAX_MS - HOST_IDLE_CLOSE_MIN_MS + 1));
      this.hostIdleCloseTimeoutId = setTimeout(() => {
        this.closeHostIdleRoom();
      }, delayMs);
    }
    onHostLobbyRoomActivity(): void {
      if (!this.hostMode) return;
      if (this.isHostSoloWithOptionalAi()) this.scheduleHostIdleCloseTimer();
      else this.clearHostIdleCloseTimer();
    }
    closeHostIdleRoom(): void {
      this.clearHostIdleCloseTimer();
      if (!this.isHostSoloWithOptionalAi() || !this.gameChannelName) return;
      this.controller?.goToScreen(x.ScreenType.CustomGame, {
        messages: [{ text: this.strings.get('GUI:HostIdleRoomClosed') }],
      });
    }
    onViewportChange() {
      (this.createGameBox && this.createGameBox.applyOptions((e) => (e.viewport = this.uiScene.viewport)),
        this.passBox && this.passBox.applyOptions((e) => (e.viewport = this.uiScene.viewport)));
    }
    onUnstack(n?: LobbyMapSelection) {
      if (this.wolCon.isOpen() && this.gameChannelName) {
        if (n) {
          let t = n.gameMode.id !== this.gameOpts!.gameMode;
          var o = n.mapName !== this.gameOpts!.mapName;
          this.gameOpts!.gameMode = n.gameMode.id;
          if (t && isRaceGameModeId(n.gameMode.id)) {
            this.gameOpts!.aiPlayers.forEach((bot, index) => {
              if (!bot) return;
              this.gameOpts!.aiPlayers[index] = undefined;
              this.slotsInfo![index] = { type: C.SlotType.Open };
            });
          }
          let i = this.mapList.getByName(n.mapName)!,
            r = n.changedMapFile ?? this.currentMapFile!;
          this.currentMapFile = r;
          if (isSpecialMissionGameModeId(n.gameMode.id)) {
            for (let slotIndex = 1; slotIndex < this.slotsInfo!.length; slotIndex++) {
              const occupied = this.slotsInfo![slotIndex];
              if (occupied?.type === C.SlotType.Player && occupied.name) this.kickPlayer(occupied.name);
            }
          }
          var l = g.findIndexReverse(
              this.slotsInfo!,
              (e, t) =>
                e.type === C.SlotType.Ai ||
                (e.type === C.SlotType.Player && (this.observerSlotIndex !== t || 0 === t)) ||
                e.type === C.SlotType.Open,
            ),
            c = Math.min(9, i.maxSlots + (0 === this.observerSlotIndex ? 1 : 0)),
            h = Math.max(0, l + 1 - c);
          for (let a = 0; a < h; a++) {
            let e = this.slotsInfo![l - a]! as MutableSlotInfo;
            (e.type === C.SlotType.Player
              ? this.kickPlayer(e.name!)
              : e.type === C.SlotType.Ai && (this.gameOpts!.aiPlayers[l - a] = void 0),
              (e.type = C.SlotType.Closed));
          }
          for (let e = l + 1; e < c; e++) {
            const slot = this.slotsInfo![e]! as MutableSlotInfo;
            slot.type = this.preferredHostOpts!.slotsClosed.has(e)
              ? C.SlotType.Closed
              : this.observerSlotIndex === e
                ? C.SlotType.OpenObserver
                : C.SlotType.Open;
          }
          let s = this.gameModes.getById(this.gameOpts!.gameMode).mpDialogSettings;
          if (
            ([...this.gameOpts!.humanPlayers, ...this.gameOpts!.aiPlayers].forEach((e) => {
              e &&
                (e.startPos > i.maxSlots - 1 && (e.startPos = d.RANDOM_START_POS),
                t && (e.teamId = s.alliesAllowed && s.mustAlly ? 0 : d.NO_TEAM_ID));
            }),
            o)
          ) {
            for (var u of this.playerReadyStatus.keys()) this.playerReadyStatus.set(u, !1);
            this.playerHasMapStatus.clear();
          }
          (this.syncSpecialMissionRoom(),
            this.sendGameSlotInfo(),
            this.sendModeMaxSlots(),
            this.applyGameOption((e) => {
              ((e.mapName = i.fileName),
                (e.mapDigest = v.MapDigest.compute(r)),
                (e.mapSizeBytes = r.getSize()),
                (e.mapTitle = getSafeMapTitle(i.getFullMapTitle(this.strings), i.official)),
                (e.maxSlots = this.specialMissionLock ? 1 : i.maxSlots),
                (e.mapOfficial = i.official));
            }),
            this.localPrefs.setItem(p.StorageKey.LastMap, i.fileName),
            this.localPrefs.setItem(p.StorageKey.LastMode, String(n.gameMode.id)));
        }
        (this.updateMapPreview(this.currentMapFile), this.initView(), this.onHostLobbyRoomActivity());
        if (n?.redirectedFromTitle && n.redirectedToTitle) {
          this.addSystemMessage(officialMapRedirectMessage(n.redirectedFromTitle, n.redirectedToTitle));
        }
      } else this.onWolClose();
    }
    async onStack() {
      (this.clearHostIdleCloseTimer(), await this.unrender());
    }
    initView() {
      (this.initLobbyForm(),
        this.refreshSidebarButtons(),
        this.refreshSidebarMpText(),
        this.controller!.showSidebarButtons(),
        (this.gservPingIntervalId = setInterval(() => {
          this.updateGservPing();
        }, 3e4)));
      this.flushOfficialMapRedirectMessage();
    }
    flushOfficialMapRedirectMessage() {
      const message = this.pendingOfficialMapRedirectMessage;
      this.pendingOfficialMapRedirectMessage = undefined;
      if (message) this.addSystemMessage(message);
    }
    async initHostOptions(observe: boolean, cancelToken: CancellationToken) {
      const preferredOptions = this.localPrefs.getItem(p.StorageKey.PreferredGameOpts);
      const lastCountry = this.localPrefs.getItem(p.StorageKey.LastPlayerCountry);
      const lastColor = this.localPrefs.getItem(p.StorageKey.LastPlayerColor);
      const lastMap = this.localPrefs.getItem(p.StorageKey.LastMap);
      const lastMode = this.localPrefs.getItem(p.StorageKey.LastMode);
      const rememberedMap = lastMap ? this.mapList.getByName(lastMap) : void 0;
      let gameModeId = rememberedMap && lastMode && this.gameModes.hasId(Number(lastMode)) ? Number(lastMode) : 1;
      let gameMode = this.gameModes.getById(gameModeId);
      let map = rememberedMap?.gameModes.find((entry) => entry.mapFilter === gameMode.mapFilter)
        ? rememberedMap
        : (() => {
            gameModeId = 1;
            gameMode = this.gameModes.getById(gameModeId);
            return this.mapList.getAll().find((entry) => entry.gameModes.find((mode) => gameMode.mapFilter === mode.mapFilter))!;
          })();
      const redirectedFileName = await pickOfficialMapRedirect(
        map.getFullMapTitle(this.strings),
        map.official,
        Engine.getActiveMod(),
        (name) => this.mapList.getByName(name),
        gameModeId,
      );
      if (redirectedFileName) {
        const redirected = this.mapList.getByName(redirectedFileName);
        if (redirected) {
          this.pendingOfficialMapRedirectMessage = officialMapRedirectMessage(
            map.getFullMapTitle(this.strings),
            redirected.getFullMapTitle(this.strings),
          );
          map = redirected;
          this.localPrefs.setItem(p.StorageKey.LastMap, map.fileName);
        }
      }
      const mapFile = await this.mapFileLoader.load(map.fileName);
      if (!cancelToken.isCancelled()) {
        this.currentMapFile = mapFile;
        const hostOptions = (this.preferredHostOpts = new m.PreferredHostOpts());
        if (preferredOptions) hostOptions.unserialize(preferredOptions);
        else hostOptions.applyMpDialogSettings(this.rules.mpDialogSettings);
        const settings = this.gameModes.getById(gameModeId).mpDialogSettings;
        this.gameOpts = {
          gameMode: gameModeId,
          shortGame: hostOptions.shortGame,
          mcvRepacks: hostOptions.mcvRepacks,
          cratesAppear: hostOptions.cratesAppear,
          superWeapons: hostOptions.superWeapons,
          gameSpeed: hostOptions.gameSpeed,
          credits: hostOptions.credits,
      raceSettings: hostOptions.raceSettings,
          unitCount: hostOptions.unitCount,
          buildOffAlly: hostOptions.buildOffAlly,
          hostTeams: hostOptions.hostTeams,
          destroyableBridges: hostOptions.destroyableBridges,
          multiEngineer: hostOptions.multiEngineer,
          noDogEngiKills: hostOptions.noDogEngiKills,
          instantCapture: hostOptions.instantCapture,
          delayedOils: hostOptions.delayedOils,
          humanPlayers: [
            {
              name: this.hostPlayerName!,
              countryId:
                observe
                  ? d.OBS_COUNTRY_ID
                  : lastCountry !== void 0 && Number(lastCountry) < this.getAvailablePlayerCountries().length
                    ? Number(lastCountry)
                    : d.RANDOM_COUNTRY_ID,
              colorId:
                !observe && lastColor !== void 0 && Number(lastColor) < this.getAvailablePlayerColors().length
                  ? Number(lastColor)
                  : d.RANDOM_COLOR_ID,
              startPos: d.RANDOM_START_POS,
              teamId: settings.mustAlly ? 0 : d.NO_TEAM_ID,
            },
          ],
          aiPlayers: new Array(8).fill(void 0),
          mapName: map.fileName,
          mapDigest: v.MapDigest.compute(mapFile),
          mapSizeBytes: mapFile.getSize(),
          mapTitle: getSafeMapTitle(map.getFullMapTitle(this.strings), map.official),
          maxSlots: map.maxSlots,
          mapOfficial: map.official,
        };
        this.slotsInfo = [{ type: C.SlotType.Player, name: this.hostPlayerName! }];
        for (let index = 1; index < 9; ++index)
          this.slotsInfo.push({
            type: hostOptions.slotsClosed.has(index)
              ? C.SlotType.Closed
              : this.observerSlotIndex === index
                ? C.SlotType.OpenObserver
                : index < map.maxSlots + (observe ? 1 : 0)
                  ? C.SlotType.Open
                  : C.SlotType.Closed,
          });
        this.playerProfiles.clear();
        this.syncSpecialMissionRoom();
      }
    }
    syncSpecialMissionRoom(): void {
      const gameOpts = this.gameOpts;
      const slotsInfo = this.slotsInfo;
      if (!gameOpts || !slotsInfo) {
        this.specialMissionLock = !1;
        this.specialMissionBriefing = undefined;
        return;
      }
      let map: InstanceType<typeof T.MapFile> | undefined;
      if (isSpecialMissionGameModeId(gameOpts.gameMode) && this.currentMapFile) {
        try {
          map = new T.MapFile(this.currentMapFile);
        } catch {
          map = undefined;
        }
      }
      const result = applySpecialMissionRoom({
        gameOpts,
        slotsInfo,
        map,
        countryNames: this.getAvailablePlayerCountries(),
        colorNames: [...this.rules.getMultiplayerColors().keys()],
        strings: this.strings,
      });
      this.specialMissionLock = result.lockScenarioSlots;
      this.specialMissionBriefing = result.briefing;
    }
    refreshSpecialMissionUi(): void {
      let map: InstanceType<typeof T.MapFile> | undefined;
      if (this.gameOpts && isSpecialMissionGameModeId(this.gameOpts.gameMode) && this.currentMapFile) {
        try {
          map = new T.MapFile(this.currentMapFile);
        } catch {
          map = undefined;
        }
      }
      const result = describeSpecialMissionRoom({
        gameMode: this.gameOpts?.gameMode ?? 0,
        map,
        strings: this.strings,
      });
      this.specialMissionLock = result.lockScenarioSlots;
      this.specialMissionBriefing = result.briefing;
    }
    updateGservPing() {
      if (this.wolCon.isOpen()) {
        if (this.gameChannelName && this.wolCon.isInChannel(this.gameChannelName)) {
          this.gservPingUpdateTask?.cancel();
          let e = (this.gservPingUpdateTask = new w.Task(async (e) => {
            await k.sleep(250, e);
            var t = [...this.gservCandidates.values()];
            const currentGameServer = this.currentGameServer;
            currentGameServer && !t.some((e) => e.id === currentGameServer.id) && t.push(currentGameServer);
            let i = !1;
            for (var r of t) {
              e?.throwIfCancelled();
              var s = await this.pingGserv(r.url, e);
              if (void 0 !== s) {
                this.wolCon.sendGservPing(r.id, s);
                i = !0;
              }
            }
            i && this.hostMode && this.updatePings();
          }));
          e.start().catch((e) => {
            e instanceof A.OperationCanceledError || console.error(e);
          });
        }
      } else this.onWolClose();
    }
    async pingGserv(e: string, t?: CancellationToken): Promise<number | undefined> {
      const pingCon = GservConnection.factory(AppLogger.get('gserv-ping'));
      try {
        (await pingCon.connect(e, {
          cancelToken: t,
          timeoutSeconds: 5,
        }),
          t?.throwIfCancelled());
        var i = await pingCon.ping(5);
        return (t?.throwIfCancelled(), i);
      } catch (err) {
        if (err instanceof A.OperationCanceledError) return;
        console.error(err);
        // Report unreachable so WOL can avoid selecting this node for the room.
        return b.UNREACHABLE_PING_MS;
      } finally {
        pingCon.close();
      }
    }
    handleError(e: unknown, t: string, isCurrent: () => boolean = () => true): void {
      if (!isCurrent()) return;
      (this.errorHandler.handle(e, t, () => {
        if (!isCurrent()) return;
        this.controller?.goToScreen(x.ScreenType.CustomGame, {});
      }),
        this.hostOptsIntervalId && clearInterval(this.hostOptsIntervalId),
        this.gservPingIntervalId && clearInterval(this.gservPingIntervalId));
    }
    showPasswordBox(t: (password: string) => void, e: () => void): void {
      let [i] = this.jsxRenderer.render(
        n.jsx(LobbyHtmlView, {
          innerRef: (e: HtmlReactElement<PasswordBoxProps>) => (this.passBox = e),
          component: s.PasswordBox,
          props: {
            strings: this.strings,
            onSubmit: (e: string) => {
              (t(e), i.destroy());
            },
            onDismiss: () => {
              (e(), i.destroy());
            },
            viewport: this.uiScene.viewport,
          },
        }),
      );
      (this.uiScene.add(i),
        this.disposables.add(
          i,
          () => this.uiScene.remove(i),
          () => (this.passBox = void 0),
        ));
    }
    showCreateGameBox(r: (roomDescription: string, password: string, observe: boolean) => void, e: () => void): void {
      let [s] = this.jsxRenderer.render(
        n.jsx(LobbyHtmlView, {
          component: a.CreateGameBox,
          innerRef: (e: HtmlReactElement<CreateGameBoxProps>) => (this.createGameBox = e),
          props: {
            strings: this.strings,
            onSubmit: (e: string, t: string, i: boolean) => {
              (s.destroy(), r(e, t, i));
            },
            onDismiss: () => {
              (s.destroy(), e());
            },
            viewport: this.uiScene.viewport,
          },
        }),
      );
      (this.uiScene.add(s),
        this.disposables.add(
          s,
          () => this.uiScene.remove(s),
          () => (this.createGameBox = void 0),
        ));
    }
    getAvailablePlayerCountryRules(): ReturnType<LobbyRules['getMultiplayerCountries']> {
      return this.rules.getMultiplayerCountries();
    }
    getAvailablePlayerCountries(): string[] {
      return this.getAvailablePlayerCountryRules().map((e) => e.name);
    }
    getAvailablePlayerColors(): string[] {
      return [...this.rules.getMultiplayerColors().values()].map((e) => e.asHexString());
    }
    getAvailableStartPositions(): number[] {
      return new Array(this.gameOpts?.maxSlots ?? 8).fill(0).map((e, t) => t);
    }
    getSelectablePlayerColors(): string[] {
      let t: string[] = [];
      this.formModel &&
        this.formModel.playerSlots.forEach((e) => {
          e && t.push(e.color);
        });
      let e = this.getAvailablePlayerColors();
      return [d.RANDOM_COLOR_NAME].concat(e.filter((e) => e && -1 === t.indexOf(e)));
    }
    getSelectableStartPositions(): number[] {
      let t: number[] = [];
      this.formModel &&
        this.formModel.playerSlots.forEach((e) => {
          e && t.push(e.startPos);
        });
      let e = this.getAvailableStartPositions();
      return [d.RANDOM_START_POS].concat(e.filter((e) => !t.includes(e)));
    }
    initFormModel(): void {
      const settings = this.rules.mpDialogSettings as LobbyMpDialogSettings;
      const countryUiNames: Array<[string, string]> = [
        [d.RANDOM_COUNTRY_NAME, d.RANDOM_COUNTRY_UI_NAME],
        [d.OBS_COUNTRY_NAME, d.OBS_COUNTRY_UI_NAME],
        ...this.getAvailablePlayerCountryRules().map((country) => [country.name, country.uiName] as [string, string]),
      ];
      const countryUiTooltips: Array<[string, string]> = [
        [d.RANDOM_COUNTRY_NAME, d.RANDOM_COUNTRY_UI_TOOLTIP],
        [d.OBS_COUNTRY_NAME, d.OBS_COUNTRY_UI_TOOLTIP],
        ...this.getAvailablePlayerCountryRules()
          .filter((country) => country.uiTooltip !== undefined)
          .map((country) => [country.name, country.uiTooltip!] as [string, string]),
      ];
      this.formModel = {
        strings: this.strings,
        countryUiNames: new Map(countryUiNames),
        countryUiTooltips: new Map(countryUiTooltips),
        availablePlayerCountries: [d.RANDOM_COUNTRY_NAME].concat(this.getAvailablePlayerCountries()),
        availablePlayerColors: this.getSelectablePlayerColors(),
        availableAiNames: this.getAvailableAiNames(this.gameOpts?.gameMode),
        availableStartPositions: this.getSelectableStartPositions(),
        maxTeams: 4,
        lobbyType: c.LobbyType.MultiplayerGuest,
        messages: this.messages,
        chatHistory: this.chatHistory,
        channels: [],
        localUsername: this.wolCon.getCurrentUser(),
        mpDialogSettings: settings,
        onSendMessage: (e) => {
          if (isContentSafetyMode() && e.recipient.type !== B.ChatRecipientType.Whisper) return;
          e.value.length
            ? this.wolCon.isOpen() &&
              this.gameChannelName &&
              (this.wolCon.sendChatMessage(e.value, e.recipient),
              e.recipient.type === B.ChatRecipientType.Whisper &&
                (this.chatHistory.lastWhisperTo.value = e.recipient.name))
            : this.addSystemMessage(this.strings.get('TXT_ENTER_MESSAGE'));
        },
        onCountrySelect: (e, t) => {
          this.wolCon.isOpen() &&
            this.gameChannelName &&
            (this.sendPlayerInfo(
              this.getCountryIdByName(e),
              this.getColorIdByName(this.getPlayerSlot(t).color),
              this.getPlayerSlot(t).startPos,
              this.getPlayerSlot(t).team,
              t,
            ),
            this.updateFormModel());
        },
        onColorSelect: (e, t) => {
          this.wolCon.isOpen() &&
            this.gameChannelName &&
            (this.sendPlayerInfo(
              this.getCountryIdByName(this.getPlayerSlot(t).country),
              this.getColorIdByName(e),
              this.getPlayerSlot(t).startPos,
              this.getPlayerSlot(t).team,
              t,
            ),
            this.updateFormModel());
        },
        onStartPosSelect: (e, t) => {
          this.wolCon.isOpen() &&
            this.gameChannelName &&
            (this.sendPlayerInfo(
              this.getCountryIdByName(this.getPlayerSlot(t).country),
              this.getColorIdByName(this.getPlayerSlot(t).color),
              e,
              this.getPlayerSlot(t).team,
              t,
            ),
            this.updateFormModel());
        },
        onTeamSelect: (e, t) => {
          this.wolCon.isOpen() &&
            this.gameChannelName &&
            (this.sendPlayerInfo(
              this.getCountryIdByName(this.getPlayerSlot(t).country),
              this.getColorIdByName(this.getPlayerSlot(t).color),
              this.getPlayerSlot(t).startPos,
              e,
              t,
            ),
            this.updateFormModel());
        },
        onSlotChange: (e, t, i) => {
          this.wolCon.isOpen() && this.gameChannelName && this.changeSlotType(e, t, i);
        },
        onToggleShortGame: (t) => this.applyGameOption((e) => (e.shortGame = t)),
        onToggleMcvRepacks: (t) => this.applyGameOption((e) => (e.mcvRepacks = t)),
        onToggleCratesAppear: (t) => this.applyGameOption((e) => (e.cratesAppear = t)),
        onToggleSuperWeapons: (t) => this.applyGameOption((e) => (e.superWeapons = t)),
        onToggleBuildOffAlly: (t) => this.applyGameOption((e) => (e.buildOffAlly = t)),
        onToggleHostTeams: (t) => this.applyGameOption((e) => (e.hostTeams = t)),
        onToggleDestroyableBridges: (t) => this.applyGameOption((e) => (e.destroyableBridges = t)),
        onToggleMultiEngineer: (t) =>
          this.applyGameOption((e) => {
            (e.multiEngineer = t) && (e.instantCapture = !0);
          }),
        onToggleNoDogEngiKills: (t) => this.applyGameOption((e) => (e.noDogEngiKills = t)),
        onToggleInstantCapture: (t) => this.applyGameOption((e) => (e.instantCapture = t)),
        onToggleDelayedOils: (t) => this.applyGameOption((e) => (e.delayedOils = t)),
        onChangeGameSpeed: (t) => this.applyGameOption((e) => (e.gameSpeed = t)),
        onChangeRaceSettings: (value) => this.applyGameOption((options) => (options.raceSettings = value)),
        onChangeCredits: (t) => this.applyGameOption((e) => (e.credits = t)),
        onChangeUnitCount: (t) => this.applyGameOption((e) => (e.unitCount = t)),
        activeSlotIndex: -1,
        teamsAllowed: !0,
        teamsRequired: !1,
        playerSlots: [],
        shortGame: !0,
        mcvRepacks: !0,
        cratesAppear: !0,
        superWeapons: !0,
        buildOffAlly: !0,
        hostTeams: !1,
        destroyableBridges: !0,
        multiEngineer: !1,
        multiEngineerCount:
          Math.ceil((1 - this.rules.general.engineerCaptureLevel) / this.rules.general.engineerDamage) + 1,
        noDogEngiKills: !1,
        instantCapture: !0,
        delayedOils: !1,
        gameSpeed: 6,
        credits: settings.money,
        unitCount: settings.unitCount,
        lockScenarioSlots: !1,
      };
      this.playerReadyStatus.clear();
      this.playerHasMapStatus.clear();
      this.messages.length = 0;
    }
    getPlayerSlot(index: number): import('./component/viewmodel/lobby').LobbyPlayerSlot {
      const slot = this.formModel.playerSlots[index];
      if (!slot) throw new Error(`Lobby player slot ${index} is unavailable`);
      return slot;
    }
    applyGameOption(e: (options: GameOptions) => void): void {
      if (!this.hostMode) throw new Error("Can't change options when not a host");
      if (!this.wolCon.isOpen()) return this.onWolClose();
      const gameOpts = this.gameOpts;
      const preferredHostOpts = this.preferredHostOpts;
      if (!gameOpts || !preferredHostOpts) throw new Error('Host lobby options are not initialized');
      e(gameOpts);
      f.GameOptSanitizer.sanitize(gameOpts, this.rules);
      this.updateFormModel();
      this.sendGameOpts();
      this.localPrefs.setItem(p.StorageKey.PreferredGameOpts, preferredHostOpts.applyGameOpts(gameOpts).serialize());
      this.onHostLobbyRoomActivity();
    }
    changeSlotType(e: SlotOccupation, t: number, i?: AiDifficulty): void {
      if (!this.hostMode) throw new Error('Only host can change slot type');
      if (0 === t) throw new Error('Change slot type of host');
      const playerSlot = this.getPlayerSlot(t);
      const slotsInfo = this.slotsInfo;
      const gameOpts = this.gameOpts;
      const preferredHostOpts = this.preferredHostOpts;
      if (!slotsInfo || !gameOpts || !preferredHostOpts) throw new Error('Host lobby state is not initialized');
      const slot = slotsInfo[t]! as MutableSlotInfo;
      if (playerSlot.occupation === e && slot.type === C.SlotType.Player && i === void 0) return;
      if (playerSlot.occupation === c.SlotOccupation.Occupied) {
        if (slot.type === C.SlotType.Player) this.kickPlayer(slot.name!);
        else gameOpts.aiPlayers[t] = void 0;
      }
      const settings = this.gameModes.getById(gameOpts.gameMode).mpDialogSettings;
      if (e === c.SlotOccupation.Closed) {
        slot.type = C.SlotType.Closed;
        preferredHostOpts.slotsClosed.add(t);
      } else if (e === c.SlotOccupation.Open) {
        slot.type = t === this.observerSlotIndex ? C.SlotType.OpenObserver : C.SlotType.Open;
        preferredHostOpts.slotsClosed.delete(t);
      } else if (e === c.SlotOccupation.Occupied && i !== void 0) {
        slot.type = C.SlotType.Ai;
        slot.difficulty = i;
        gameOpts.aiPlayers[t] = {
          difficulty: i,
          countryId: d.RANDOM_COUNTRY_ID,
          colorId: d.RANDOM_COLOR_ID,
          startPos: d.RANDOM_START_POS,
          teamId: settings.mustAlly ? 3 : d.NO_TEAM_ID,
        };
        preferredHostOpts.slotsClosed.delete(t);
      }
      this.updateFormModel();
      this.sendGameSlotInfo();
      this.sendGameOpts();
      this.sendModeMaxSlots();
      this.localPrefs.setItem(p.StorageKey.PreferredGameOpts, preferredHostOpts.serialize());
      this.onHostLobbyRoomActivity();
    }
    getCountryNameById(e: number): string {
      let t;
      return (
        (t =
          e === d.RANDOM_COUNTRY_ID
            ? d.RANDOM_COUNTRY_NAME
            : e === d.OBS_COUNTRY_ID
              ? d.OBS_COUNTRY_NAME
              : this.getAvailablePlayerCountries()[e]),
        t
      );
    }
    getCountryIdByName(t: string): number {
      let i;
      if (t === d.RANDOM_COUNTRY_NAME) i = d.RANDOM_COUNTRY_ID;
      else if (t === d.OBS_COUNTRY_NAME) i = d.OBS_COUNTRY_ID;
      else {
        let e = this.getAvailablePlayerCountries();
        i = e.indexOf(t);
      }
      return i;
    }
    getColorNameById(e: number): string {
      let t;
      return ((t = e === d.RANDOM_COLOR_ID ? d.RANDOM_COLOR_NAME : this.getAvailablePlayerColors()[e]), t);
    }
    getColorIdByName(t: string): number {
      let i;
      if (t === d.RANDOM_COLOR_NAME) i = d.RANDOM_COLOR_ID;
      else {
        let e = this.getAvailablePlayerColors();
        if (((i = e.indexOf(t)), -1 === i)) throw new Error(`Color ${t} not found in available player colors`);
      }
      return i;
    }
    sendPlayerInfo(t: number, i: number, r: number, s: number, a?: number): void {
      if (!this.hostPlayerName) throw new Error('Host player name not yet set.');
      if (this.hostMode) {
        if (void 0 !== a && a !== this.formModel.activeSlotIndex) {
          const gameOpts = this.gameOpts;
          const slot = this.slotsInfo?.[a] as MutableSlotInfo | undefined;
          if (!gameOpts || !slot) throw new Error('Host lobby state is not initialized');
          if (slot.type !== C.SlotType.Ai && !gameOpts.hostTeams)
            throw new Error("Can't change country and color for a non-AI slot");
          let player: GameOptions['humanPlayers'][number] | NonNullable<GameOptions['aiPlayers'][number]> | undefined =
            gameOpts.aiPlayers[a];
          if (!player) {
            if (!gameOpts.hostTeams) throw new Error('No AI found in slot ' + a);
            if (slot.type !== C.SlotType.Player)
              return void console.warn(`Can't change player info for ${C.SlotType[slot.type]} slot at ` + a);
            player = gameOpts.humanPlayers.find((player) => player.name === slot.name);
          }
          if (!player) throw new Error('No human player found in slot ' + a);
          ((player.countryId = t), (player.colorId = i), (player.startPos = r), (player.teamId = s));
        } else this.updatePlayerInfo(this.hostPlayerName, t, i, r, s);
        (this.updateFormModel(), this.sendGameOpts(), this.onHostLobbyRoomActivity());
      } else this.wolCon.sendPlayerOpts(this.hostPlayerName, t, i, r, s);
      (void 0 !== a && a !== this.formModel.activeSlotIndex) ||
        (t !== d.OBS_COUNTRY_ID &&
          (t !== d.RANDOM_COUNTRY_ID
            ? this.localPrefs.setItem(p.StorageKey.LastPlayerCountry, String(t))
            : this.localPrefs.removeItem(p.StorageKey.LastPlayerCountry),
          i !== d.RANDOM_COLOR_ID
            ? this.localPrefs.setItem(p.StorageKey.LastPlayerColor, String(i))
            : this.localPrefs.removeItem(p.StorageKey.LastPlayerColor)));
    }
    updatePlayerInfo(t: string, e: number, i: number, r: number, s: number, a = !1): void {
      if (!this.hostMode) throw new Error('Method should only be used in host mode');
      const gameOpts = this.gameOpts;
      if (!gameOpts) throw new Error('Host lobby options are not initialized');
      let n = gameOpts.humanPlayers.find((e) => e.name === t);
      n
        ? ((n.countryId = e), (n.colorId = i), a || ((n.startPos = r), (n.teamId = s)))
        : console.error("Can't set country/color for non-existent player " + t);
    }
    private getAvailableAiNames(gameMode?: number): ReadonlyMap<AiDifficulty, string> {
      return !this.botsEnabled || isRaceGameModeId(gameMode) ? new Map() : d.aiUiNames;
    }
    updateFormModel(): void {
      const gameOpts = this.gameOpts;
      const slotsInfo = this.slotsInfo;
      if (gameOpts) {
        ((this.formModel.gameSpeed = gameOpts.gameSpeed),
          (this.formModel.credits = gameOpts.credits),
          (this.formModel.raceSettings = gameOpts.raceSettings),
          (this.formModel.unitCount = gameOpts.unitCount),
          (this.formModel.shortGame = gameOpts.shortGame),
          (this.formModel.superWeapons = gameOpts.superWeapons),
          (this.formModel.buildOffAlly = gameOpts.buildOffAlly),
          (this.formModel.hostTeams = gameOpts.hostTeams),
          (this.formModel.mcvRepacks = gameOpts.mcvRepacks),
          (this.formModel.cratesAppear = gameOpts.cratesAppear),
          (this.formModel.destroyableBridges = gameOpts.destroyableBridges),
          (this.formModel.multiEngineer = gameOpts.multiEngineer),
          (this.formModel.noDogEngiKills = gameOpts.noDogEngiKills),
          (this.formModel.instantCapture = gameOpts.instantCapture),
          (this.formModel.delayedOils = gameOpts.delayedOils));
      }
      if (gameOpts && slotsInfo) {
        let availableSlots = gameOpts.maxSlots;
        slotsInfo.forEach((slot, index) => {
          if (index !== this.observerSlotIndex) {
            if (availableSlots) {
              availableSlots--;
              this.formModel.playerSlots[index] = {
                country: d.RANDOM_COUNTRY_NAME,
                color: d.RANDOM_COLOR_NAME,
                startPos: d.RANDOM_START_POS,
                team: d.NO_TEAM_ID,
              };
            } else this.formModel.playerSlots[index] = void 0;
          } else
            this.formModel.playerSlots[index] = {
              country: d.RANDOM_COUNTRY_NAME,
              color: d.RANDOM_COLOR_NAME,
              startPos: d.RANDOM_START_POS,
              team: d.NO_TEAM_ID,
            };
        });
        slotsInfo.forEach((slot, index) => {
          const playerSlot = this.formModel.playerSlots[index];
          if (!playerSlot) return;
          playerSlot.occupation =
            slot.type === C.SlotType.Closed
              ? c.SlotOccupation.Closed
              : slot.type === C.SlotType.Open || slot.type === C.SlotType.OpenObserver
                ? c.SlotOccupation.Open
                : c.SlotOccupation.Occupied;
          playerSlot.type =
            slot.type === C.SlotType.OpenObserver || index === this.observerSlotIndex
              ? c.SlotType.Observer
              : slot.type === C.SlotType.Ai
                ? c.SlotType.Ai
                : c.SlotType.Player;
          if (slot.type === C.SlotType.Ai) {
            playerSlot.aiDifficulty = gameOpts.aiPlayers[index]?.difficulty ?? slot.difficulty;
            playerSlot.status = c.PlayerStatus.Ready;
          } else if (slot.type === C.SlotType.Player) {
            playerSlot.name = slot.name;
            playerSlot.status =
              slot.name === this.hostPlayerName
                ? c.PlayerStatus.Host
                : this.playerReadyStatus.get(slot.name)
                  ? c.PlayerStatus.Ready
                  : c.PlayerStatus.NotReady;
          }
        });
      }
      this.formModel.raceMode = isRaceGameModeId(gameOpts?.gameMode);
      this.formModel.availableAiNames = this.getAvailableAiNames(gameOpts?.gameMode);
      const humanPlayers = gameOpts?.humanPlayers ?? [];
      const aiPlayers = gameOpts?.aiPlayers ?? [];
      const settings = gameOpts ? this.gameModes.getById(gameOpts.gameMode).mpDialogSettings : void 0;
      const playerPings = this.playerPings ?? [];
      this.formModel.playerSlots.forEach((playerSlot, index) => {
        if (!playerSlot || !humanPlayers.length) return;
        if (playerSlot.occupation === c.SlotOccupation.Occupied) {
          const humanPlayer = humanPlayers.find((player) => player.name === playerSlot.name);
          const aiPlayer = aiPlayers[index];
          const player = humanPlayer ?? aiPlayer;
          if (player) {
            ((playerSlot.country = this.getCountryNameById(player.countryId)),
              (playerSlot.color = this.getColorNameById(player.colorId)),
              (playerSlot.startPos = player.startPos),
              (playerSlot.team = player.teamId));
          }
          const ping = playerPings.find((entry) => !!playerSlot.name && entry.playerName === playerSlot.name);
          if (ping) playerSlot.ping = 0 < ping.ping ? ping.ping : void 0;
          if (playerSlot.type === c.SlotType.Player && playerSlot.name)
            playerSlot.playerProfile = this.playerProfiles.get(playerSlot.name);
        } else if (index === this.observerSlotIndex) playerSlot.country = d.OBS_COUNTRY_NAME;
        else {
          playerSlot.country = d.RANDOM_COUNTRY_NAME;
          if (settings) playerSlot.team = settings.mustAlly ? 3 : d.NO_TEAM_ID;
        }
      });
      if (!this.hostMode)
        this.formModel.activeSlotIndex = slotsInfo
          ? slotsInfo.findIndex((slot) => slot.type === C.SlotType.Player && slot.name === this.wolCon.getCurrentUser())
          : -1;
      this.formModel.availablePlayerColors = this.getSelectablePlayerColors();
      this.formModel.availableStartPositions = this.getSelectableStartPositions();
      if (gameOpts) {
        const settings = this.gameModes.getById(gameOpts.gameMode).mpDialogSettings;
        this.formModel.teamsAllowed = settings.alliesAllowed;
        this.formModel.teamsRequired = settings.mustAlly;
      }
      this.formModel.lockScenarioSlots = this.specialMissionLock;
      if (this.specialMissionLock && this.observerSlotIndex >= 0)
        this.formModel.playerSlots[this.observerSlotIndex] = void 0;
      if (this.lobbyForm && humanPlayers.length) this.lobbyForm.refresh();
    }
    addSystemMessage(e: string, t = !1): void {
      this.lobbyForm &&
        (this.messages.push({
          text: e,
          untrustedContent: t,
        }),
        this.lobbyForm.refresh());
    }
    sendGameOpts(): void {
      if (!this.hostMode) throw new Error('Should only be used in host mode');
      const gameOpts = this.gameOpts;
      const slotsInfo = this.slotsInfo;
      const gameChannelName = this.gameChannelName;
      if (!gameOpts || !slotsInfo || !gameChannelName || !this.wolCon.isOpen()) return;
      gameOpts.humanPlayers.forEach((player) => {
        if (player.colorId === -1) player.colorId = d.RANDOM_COLOR_ID;
      });
      this.wolCon.sendGameOpts(this.gameOptSerializer.serializeOptions(gameOpts));
      const totalSlots = slotsInfo.filter(
        (slot) =>
          slot.type === C.SlotType.Ai ||
          slot.type === C.SlotType.Player ||
          slot.type === C.SlotType.Open ||
          slot.type === C.SlotType.OpenObserver,
      ).length;
      const humanSlots = slotsInfo.filter((slot) => slot.type === C.SlotType.Player).length;
      const observerSlot = slotsInfo[this.observerSlotIndex]!;
      const modName = this.activeModMeta
        ? this.activeModMeta.name + (this.activeModMeta.version !== void 0 ? ` (${this.activeModMeta.version})` : '')
        : void 0;
      this.wolCon.sendGameTopic(
        humanSlots,
        totalSlots,
        gameOpts.aiPlayers.filter((player) => !!player).length,
        Number(observerSlot.type === C.SlotType.Player),
        observerSlot.type === C.SlotType.OpenObserver,
        gameOpts.mapName,
        this.engineModHash,
        this.hostRoomDesc,
        modName,
      );
      this.sendPingData();
    }
    handlePlayerJoinLeave(i: WolChannelEvent): void {
      if (!this.hostMode) throw new Error('Should only be used in host mode');
      if (this.wolCon.isOpen() && this.gameChannelName && this.slotsInfo) {
        if ('join' === i.type) {
          let e = this.slotsInfo.findIndex((e) => e.type === C.SlotType.Open),
            t = !1;
          if (
            -1 === e &&
            ((e = this.slotsInfo.findIndex((e) => e.type === C.SlotType.OpenObserver)), (t = !0), -1 === e)
          )
            return void this.kickPlayer(i.user.name);
          this.slotsInfo[e] = {
            type: C.SlotType.Player,
            name: i.user.name,
          };
          var r,
            s = this.gameModes.getById(this.gameOpts!.gameMode).mpDialogSettings;
          (this.gameOpts!.humanPlayers.push({
            name: i.user.name,
            countryId: t ? d.OBS_COUNTRY_ID : d.RANDOM_COUNTRY_ID,
            colorId: t ? d.OBS_COLOR_ID : d.RANDOM_COLOR_ID,
            startPos: d.RANDOM_START_POS,
            teamId: s.mustAlly ? 0 : d.NO_TEAM_ID,
          }),
            this.playerReadyStatus.set(i.user.name, !1));
          for (r of this.playerReadyStatus.keys()) this.playerReadyStatus.set(r, !1);
        } else this.removeHumanPlayer(i.user.name);
        (this.sendGameSlotInfo(), this.sendObserverSlotInfo(), this.sendGameOpts(), this.onHostLobbyRoomActivity());
      }
    }
    removeHumanPlayer(t: string): void {
      const slotsInfo = this.slotsInfo;
      const gameOpts = this.gameOpts;
      const playerPings = this.playerPings;
      if (!slotsInfo || !gameOpts || !playerPings) return;
      var i = slotsInfo.findIndex((e) => e.type === C.SlotType.Player && e.name === t);
      if (-1 !== i) {
        let e = slotsInfo[i]! as MutableSlotInfo;
        i === this.observerSlotIndex ? (e.type = C.SlotType.OpenObserver) : (e.type = C.SlotType.Open);
      }
      i = gameOpts.humanPlayers.findIndex((e) => e.name === t);
      (-1 !== i && gameOpts.humanPlayers.splice(i, 1),
        this.playerReadyStatus.delete(t),
        this.playerHasMapStatus.delete(t));
      i = playerPings.findIndex((e) => e.playerName === t);
      -1 !== i && playerPings.splice(i, 1);
    }
    kickPlayer(e: string, t?: string): void {
      this.gameChannelName &&
        this.wolCon.isInChannel(this.gameChannelName) &&
        (this.wolCon.kick([e], this.gameChannelName, t), this.removeHumanPlayer(e));
    }
    sendObserverSlotInfo(): void {
      this.wolCon.sendObserverSlot(this.observerSlotIndex);
    }
    sendGameSlotInfo(): void {
      var e;
      this.wolCon.isOpen() &&
        this.gameChannelName &&
        ((e = this.gameOptSerializer.serializeSlotData(this.slotsInfo!)), this.wolCon.sendGameSlotsInfo(e));
    }
    sendPingData(): void {
      var e;
      this.playerPings?.length &&
        ((e = this.gameOptSerializer.serializePingData(this.playerPings)), this.wolCon.sendPingData(e));
    }
    sendModeMaxSlots(): void {
      if (!this.hostMode) throw new Error('Must be in host mode');
      if (!this.slotsInfo) throw new Error('Slots info should be set by now');
      var e = this.gameChannelName;
      if (!e || !this.wolCon.isInChannel(e)) throw new Error('Must be in a game channel');
      var t = this.slotsInfo.filter((e) => e.type !== C.SlotType.Closed && e.type !== C.SlotType.Ai).length;
      this.wolCon.sendModeChannelMax(e, t);
    }
    updatePlayerPing(t: string, e: number | undefined): void {
      const playerPings = this.playerPings;
      if (!playerPings) return;
      let i = playerPings.find((e) => e.playerName === t);
      i
        ? (i.ping = e ?? 0)
        : playerPings.push({
            ping: e ?? 0,
            playerName: t,
          });
    }
    handlePlayerOptsChange(s: string, a: string): void {
      const slotsInfo = this.slotsInfo;
      const gameOpts = this.gameOpts;
      if (!slotsInfo || !gameOpts) return;
      const slotIndex = slotsInfo.findIndex((slot) => slot.type === C.SlotType.Player && slot.name === s);
      if (slotIndex === -1) return;
      const player = gameOpts.humanPlayers.find((candidate) => candidate.name === s);
      if (!player) return;
      let [countryId, colorId, startPosition, teamId] = a.slice(1).split(',').map(Number);
      countryId ??= d.RANDOM_COUNTRY_ID;
      colorId = this.getSelectablePlayerColors().includes(this.getColorNameById(colorId!)) ? colorId : player.colorId;
      startPosition = this.getSelectableStartPositions().includes(startPosition!) ? startPosition : player.startPos;
      const settings = this.gameModes.getById(gameOpts.gameMode).mpDialogSettings;
      teamId = !settings.alliesAllowed || (teamId === d.NO_TEAM_ID && settings.mustAlly)
        ? settings.mustAlly
          ? 0
          : d.NO_TEAM_ID
        : teamId;
      if (countryId === d.OBS_COUNTRY_ID || slotIndex !== this.observerSlotIndex) {
        this.updatePlayerInfo(s, countryId, colorId!, startPosition!, teamId!, gameOpts.hostTeams);
        this.sendGameOpts();
        if (countryId === d.OBS_COUNTRY_ID) {
          const observerSlot = slotsInfo[this.observerSlotIndex]!;
          if (observerSlot.type !== C.SlotType.OpenObserver) {
            if (observerSlot.type !== C.SlotType.Player || observerSlot.name !== s) {
              console.warn(`Player ${s} tried to move to an unavailable observer slot`);
              this.kickPlayer(s);
            }
          } else {
            slotsInfo[this.observerSlotIndex] = slotsInfo[slotIndex]!;
            slotsInfo[slotIndex] = { type: C.SlotType.Open };
            this.sendGameSlotInfo();
          }
        }
      } else this.kickPlayer(s);
    }
    handleGameOptReady(t: string, e: string): void {
      if (this.slotsInfo) {
        var i = this.slotsInfo.findIndex((e) => e.type === C.SlotType.Player && e.name === t);
        if (-1 === i && this.hostMode) return;
      }
      (this.playerReadyStatus.set(t, Boolean(Number(e))),
        this.hostMode ||
          t !== this.wolCon.getCurrentUser() ||
          (Number(e) && (this.acceptButtonFlashing = !1), this.refreshSidebarButtons()),
        this.hostMode &&
          ![...this.playerReadyStatus.values()].filter((e) => !1 === e).length &&
          this.sound.play(M.SoundKey.OptionsChanged, R.ChannelType.Ui));
    }
    handleGameOptHasMap(t: string, e: string): void {
      if (this.slotsInfo) {
        var i = this.slotsInfo.findIndex((e) => e.type === C.SlotType.Player && e.name === t);
        if (-1 === i && this.hostMode) return;
      }
      let r = Number(e) as WolHasMapStatus;
      (Object.values(E.WolHasMapStatus).includes(r) || (r = E.WolHasMapStatus.NoMap),
        this.playerHasMapStatus.set(t, r),
        this.hostMode || t !== this.wolCon.getCurrentUser()
          ? r !== E.WolHasMapStatus.HasMap &&
            this.gameOpts &&
            this.messages.push({
              untrustedContent: !0,
              text:
                r === E.WolHasMapStatus.MapTransfer
                  ? this.strings.get('GUI:HostMapTransfer', formatDisplayNickname(t), `"${getSafeMapTitle(this.gameOpts.mapTitle, this.gameOpts.mapOfficial)}"`)
                  : this.strings.get('GUI:HostNoMap', formatDisplayNickname(t), `"${getSafeMapTitle(this.gameOpts.mapTitle, this.gameOpts.mapOfficial)}"`) +
                    (this.hostIsFreshAccount ? ' ' + this.strings.get('GUI:HostNoMapUpload') : ''),
            })
          : this.refreshSidebarButtons());
    }
    handleGameOptObserver(e: string): void {
      this.observerSlotIndex = Number(e);
    }
    handleGameOptSlots(e: string): void {
      this.slotsInfo = this.gameOptParser.parseSlotData(e);
    }
    handleGameOptPing(e: string): void {
      this.playerPings = this.gameOptParser.parsePingData(e);
    }
    handleGameOptOptions(e: string): void {
      if (!this.gameChannelName || !this.wolCon.isInChannel(this.gameChannelName)) return;
      const gameOpts = this.gameOptParser.parseOptions(e);
      const mapChanged = !isSameLobbyMap(this.gameOpts, gameOpts);
      f.GameOptSanitizer.sanitize(gameOpts, this.rules);
      this.gameOpts = gameOpts;
      this.refreshSpecialMissionUi();
      this.refreshSidebarMpText();
      if (mapChanged && this.wolCon.isOpen()) {
        const currentUser = this.wolCon.getCurrentUser()!;
        this.playerReadyStatus.set(currentUser, !1);
        this.playerHasMapStatus.set(currentUser, E.WolHasMapStatus.NoMap);
        this.refreshSidebarButtons();
        this.wolCon.sendPlayerReady(!1);
        this.guestUpdateMapDeferred(gameOpts);
      }
    }
    guestUpdateMapDeferred(s: GameOptions): void {
      this.mapLoadTask?.cancel();
      const channelName = this.gameChannelName;
      // Periodic host option broadcasts replace the snapshot while the same map can still be downloading.
      const isCurrent = (): boolean => this.mapLoadTask === task && this.gameChannelName === channelName &&
        isSameLobbyMap(this.gameOpts, s) && this.wolCon.isOpen();
      const task = new w.Task(async (e) => {
          (this.controller!.setSidebarPreview(), (this.currentMapFile = void 0));
          var t,
            i,
            r = await this.loadAndCheckMap(s, e);
          e.throwIfCancelled();
          if (!isCurrent()) return;
          this.currentMapFile = r;
          ((t =
              !r &&
              !s.mapOfficial &&
              !this.hostIsFreshAccount &&
              s.mapSizeBytes <= (this.mapTransferService.getUrl() ? S : b).MAX_MAP_TRANSFER_BYTES),
            (i = r ? E.WolHasMapStatus.HasMap : t ? E.WolHasMapStatus.MapTransfer : E.WolHasMapStatus.NoMap),
            this.wolCon.sendPlayerHasMap(i),
            r
              ? this.updateMapPreview(r)
              : this.addSystemMessage(
                  t
                    ? this.strings.get('GUI:JoinerMapTransfer', `"${getSafeMapTitle(s.mapTitle, s.mapOfficial)}"`)
                    : this.hostIsFreshAccount
                      ? this.strings.get('GUI:HostNoMapUpload')
                      : this.strings.get('GUI:JoinerNoMap', `"${getSafeMapTitle(s.mapTitle, s.mapOfficial)}"`),
                  !0,
                ),
            this.refreshSpecialMissionUi(),
            this.refreshSidebarMpText());
        });
      this.mapLoadTask = task;
      task.start().catch((e) => {
        e instanceof A.OperationCanceledError || this.handleError(e, this.strings.get('TXT_DOWNLOAD_FAILED'), isCurrent);
      });
    }
    updateMapPreview(e: VirtualFile | undefined): void {
      try {
        var t = new l.MapPreviewRenderer(this.strings).render(
          new T.MapFile(e!),
          this.hostMode ? c.LobbyType.MultiplayerHost : c.LobbyType.MultiplayerGuest,
          this.controller!.getSidebarPreviewSize(),
          e?.filename,
        );
        this.controller!.setSidebarPreview(t);
      } catch (e) {
        (console.error('Failed to render map preview'), console.error(e), this.controller!.setSidebarPreview());
      }
    }
    async loadAndCheckMap(t: GameOptions, cancellation?: CancellationToken): Promise<VirtualFile | undefined> {
      if (this.mapList.getByName(t.mapName)) {
        let e = await this.mapFileLoader.load(t.mapName, cancellation);
        cancellation?.throwIfCancelled();
        return v.MapDigest.compute(e) === t.mapDigest && e.getSize() === t.mapSizeBytes ? e : void 0;
      }
    }
    initLobbyForm(): void {
      var [e] = this.jsxRenderer.render(
        n.jsx(LobbyHtmlView, {
          innerRef: (e: HtmlReactElement<LobbyFormProps>) => (this.lobbyForm = e),
          component: r.LobbyForm,
          props: this.formModel,
        }),
      );
      this.controller!.setMainComponent(e);
    }
    refreshSidebarButtons(): void {
      const strings = this.strings;
      const currentUser = this.wolCon.getCurrentUser()!;
      const ready = this.playerReadyStatus.get(currentUser);
      const hasMap = this.playerHasMapStatus.get(currentUser) ?? E.WolHasMapStatus.NoMap;
      const buttons: MainMenuSidebarButton[] = [
        this.hostMode
          ? {
              label: strings.get('GUI:StartGame'),
              tooltip: strings.get('STT:HostButtonGo'),
              disabled: !1,
              onClick: () => {
                if (!this.wolCon.isOpen()) return;
                const gameOpts = this.gameOpts!;
                const playerWithoutMap = [...this.playerHasMapStatus].find(([, status]) => status === E.WolHasMapStatus.NoMap)?.[0];
                if (playerWithoutMap !== void 0)
                  this.addSystemMessage(
                    this.strings.get('GUI:HostNoMap', formatDisplayNickname(playerWithoutMap), `"${getSafeMapTitle(gameOpts.mapTitle, gameOpts.mapOfficial)}"`) +
                      (this.hostIsFreshAccount ? ' ' + this.strings.get('GUI:HostNoMapUpload') : ''),
                    !0,
                  );
                else if (
                  !isSpecialMissionGameModeId(gameOpts.gameMode) &&
                  gameOpts.humanPlayers.filter((player) => player.countryId !== d.OBS_COUNTRY_ID).length < 2
                )
                  this.addSystemMessage(this.strings.get('TXT_ONLY_ONE'));
                else if (this.meetsMinimumTeams()) {
                  this.clearHostIdleCloseTimer();
                  if ([...this.playerReadyStatus.values()].some((status) => status === !1)) {
                    this.addSystemMessage(this.strings.get('GUI:HostGameStartHost'));
                    this.wolCon.sendGameStartRequest();
                  } else {
                    this.frozenGameOpts = this.gameOptParser.parseOptions(this.gameOptSerializer.serializeOptions(gameOpts));
                    this.wolCon.startGame(gameOpts.humanPlayers.map((player) => player.name));
                  }
                } else this.addSystemMessage(this.strings.get('TXT_CANNOT_ALLY'));
              },
            }
          : {
              label: ready ? strings.get('GUI:NotReady') : strings.get('GUI:Accept'),
              tooltip: ready ? strings.get('STT:NotReady') : strings.get('STT:GuestButtonAccept'),
              disabled: hasMap === E.WolHasMapStatus.NoMap,
              flashing: !ready && this.acceptButtonFlashing,
              onClick: () => {
                if (this.wolCon.isOpen() && this.gameChannelName) {
                  this.playerReadyStatus.set(currentUser, !ready);
                  this.wolCon.sendPlayerReady(!ready);
                }
              },
            },
        ...(this.hostMode
          ? [
              {
                label: strings.get('GUI:ChooseMap'),
                tooltip: strings.get('STT:HostButtonChooseMap'),
                onClick: () => {
                  this.controller?.pushScreen(x.ScreenType.MapSelection, {
                    lobbyType: c.LobbyType.MultiplayerHost,
                    gameOpts: this.gameOpts!,
                    usedSlots: () =>
                      1 +
                      g.findIndexReverse(
                        this.slotsInfo!,
                        (slot, index) =>
                          slot.type === C.SlotType.Ai ||
                          (slot.type === C.SlotType.Player && this.observerSlotIndex !== index),
                      ) -
                      (this.observerSlotIndex === 0 ? 1 : 0),
                  });
                },
              },
            ]
          : []),
        {
          label: strings.get('GUI:Back'),
          tooltip: this.hostMode ? strings.get('STT:HostButtonBack') : strings.get('STT:GuestButtonBack'),
          isBottom: !0,
          onClick: () => {
            this.controller?.goToScreen(x.ScreenType.CustomGame, {});
          },
        },
      ];
      this.controller!.setSidebarButtons(buttons, !0);
      this.refreshSidebarMpText();
    }
    meetsMinimumTeams(): boolean {
      let e = [...this.gameOpts!.humanPlayers, ...this.gameOpts!.aiPlayers]
          .filter(P.isNotNullOrUndefined)
          .filter((e) => e.countryId !== d.OBS_COUNTRY_ID),
        t = e[0]!.teamId;
      return t === d.NO_TEAM_ID || e.some((e) => e.teamId !== t);
    }
    refreshSidebarMpText(): void {
      this.gameOpts
        ? this.controller!.setSidebarMpContent({
            text:
              this.strings.get(this.gameModes.getById(this.gameOpts.gameMode).label) +
              '\n\n' +
              (!this.gameOpts.mapOfficial && isContentSafetyMode()
                ? getSafeMapTitle(this.gameOpts.mapTitle, this.gameOpts.mapOfficial)
                : this.hostMode || !this.hostIsFreshAccount || this.currentMapFile
                  ? getSafeMapTitle(this.gameOpts.mapTitle, this.gameOpts.mapOfficial)
                  : this.strings.get('GUI:CustomMap')) +
              (this.specialMissionBriefing ? '\n\n' + this.specialMissionBriefing : ''),
            icon: this.gameOpts.mapOfficial ? 'gt18.pcx' : 'settings.png',
            tooltip: this.gameOpts.mapOfficial
              ? this.strings.get('STT:VerifiedMap')
              : this.strings.get('STT:UnverifiedMap'),
          })
        : this.controller!.setSidebarMpContent({
            text: '',
          });
    }
    async onLeave(): Promise<void> {
      (this.wolCon.isOpen() &&
        this.wolCon.getCurrentUser() &&
        this.gameChannelName &&
        this.wolCon.leaveChannel(this.gameChannelName),
        this.disposables.dispose(),
        this.mapLoadTask?.cancel(),
        (this.mapLoadTask = void 0),
        this.ranksUpdateTask?.cancel(),
        (this.ranksUpdateTask = void 0),
        this.pingsUpdateTask?.cancel(),
        (this.pingsUpdateTask = void 0),
        this.gservPingUpdateTask?.cancel(),
        (this.gservPingUpdateTask = void 0),
        (this.currentMapFile = void 0),
        (this.gameChannelName = void 0),
        (this.hostPlayerName = void 0),
        (this.hostIsFreshAccount = void 0),
        (this.hostRoomDesc = ''),
        (this.gameOpts = void 0),
        (this.frozenGameOpts = void 0),
        (this.preferredHostOpts = void 0),
        (this.playerPings = this.slotsInfo = void 0),
        this.playerProfiles.clear(),
        (this.currentGameServer = void 0),
        this.gservCandidates.clear(),
        (this.acceptButtonFlashing = !1),
        this.hostOptsIntervalId && clearInterval(this.hostOptsIntervalId),
        this.gservPingIntervalId && clearInterval(this.gservPingIntervalId),
        this.clearHostIdleCloseTimer(),
        this.wolCon.onGameOpt.unsubscribe(this.handleGameOpt),
        this.wolCon.onGameStart.unsubscribe(this.handleGameStart),
        this.wolCon.onGameServer.unsubscribe(this.handleGameServer),
        this.wolCon.onLeaveChannel.unsubscribe(this.onChannelLeave),
        this.wolCon.onJoinChannel.unsubscribe(this.onChannelJoin),
        this.wolCon.onChatMessage.unsubscribe(this.onChannelMessage),
        this.wolCon.onClose.unsubscribe(this.onWolClose),
        this.wolCon.onPartyUpdate.unsubscribe(this.handlePartyUpdate),
        this.wolService.onWolConnectionLost.unsubscribe(this.onWolConLost),
        this.controller!.toggleSidebarPreview(!1),
        await this.unrender());
    }
    async unrender(): Promise<void> {
      (await this.controller!.hideSidebarButtons(), this.lobbyForm && (this.lobbyForm = void 0));
    }
  }),
  (__export_LobbyScreen = D),
  LobbyDecorate([j.Throttle(5e3)], D.prototype, 'updateGservPing', null),
  LobbyDecorate([j.Throttle(350)], D.prototype, 'sendGameOpts', null),
  LobbyDecorate([j.Throttle(350)], D.prototype, 'sendGameSlotInfo', null));
export { __export_LobbyScreen as LobbyScreen };
