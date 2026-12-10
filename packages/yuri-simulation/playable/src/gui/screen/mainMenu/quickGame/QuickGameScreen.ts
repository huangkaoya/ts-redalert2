import type { CancellationToken } from '@puzzl/core/lib/async/cancellation';
import type { Task } from '@puzzl/core/lib/async/Task';
import type { ServerRegions } from '../../../../network/ServerRegions';
import type { WolConfig } from '../../../../network/WolConfig';
import type { WolChannelEvent, WolConnection, WolGameStart } from '../../../../network/WolConnection';
import type { WolService } from '../../../../network/WolService';
import { IrcConnection } from '../../../../network/IrcConnection';
import { reportProtocolIncident } from '../../../../network/ProtocolIncidentReporter';
import type { PlayerProfile } from '../../../../network/ladder/PlayerProfile';
import type { WLadderService } from '../../../../network/ladder/WLadderService';
import type { LadderQueueType } from '../../../../network/ladder/wladderConfig';
import type { ChatDisplayMessage } from '../../../component/Chat';
import type { PartyInviteDialogProps } from '../../../component/PartyInviteDialog';
import type { GuiJsxRenderer, GuiScene, GuiSceneObject } from '../../../GuiSceneTypes';
import type { HtmlReactElement } from '../../../HtmlReactElement';
import type { MainMenuScreenController, MainMenuStrings } from '../MainMenuScreenTypes';
import type { ChatUi } from './ChatUi';
import type { QuickGameFormProps } from './component/QuickGameForm';
import { requestOnlineClientUpdate } from '../../../../pwa/generationGuard';
import { formatDisplayNickname } from '../../../../util/nicknameCodec';
import * as __dep0 from '@puzzl/core/lib/async/Task';
import * as __dep1 from '@puzzl/core/lib/async/cancellation';
import * as __dep2 from '../../../jsx/jsx';
import * as __dep3 from '../../../jsx/HtmlView';
import * as __dep4 from '../../../../engine/sound/Music';
import * as __dep5 from '../MainMenuScreen';
import * as __dep6 from '../ScreenType';
import * as __dep7 from '../../../../util/disposable/CompositeDisposable';
import * as __dep8 from '../../../../game/gameopts/constants';
import * as __dep9 from '../../../../engine/sound/SoundKey';
import * as __dep10 from '../../../../engine/sound/ChannelType';
import * as __dep11 from '../MainMenuRoute';
import * as __dep12 from './PartyState';
import * as __dep13 from './component/QuickGameForm';
import * as __dep14 from '../../../../LocalPrefs';
import * as __dep15 from '../../../../network/ladder/WLadderService';
import * as __dep16 from '../../../../network/ladder/wladderConfig';
import * as __dep17 from '../../../../network/WolError';
import * as __dep18 from '../../../../network/qmCodes';
import * as __dep19 from '../../../../network/partyCodes';
import * as __dep20 from './ChatUi';
import * as __dep21 from '../../../component/PartyInviteDialog';
let __export_QuickGameScreen;
var i: typeof __dep0,
  n: typeof __dep1,
  a: typeof __dep2,
  o: typeof __dep3,
  y: typeof __dep4,
  r: typeof __dep5,
  T: typeof __dep6,
  v: typeof __dep7,
  l: typeof __dep8,
  b: typeof __dep9,
  S: typeof __dep10,
  w: typeof __dep11,
  E: typeof __dep12,
  s: typeof __dep13,
  c: typeof __dep14,
  h: typeof __dep15,
  C: typeof __dep16,
  u: typeof __dep17,
  x: typeof __dep18,
  O: typeof __dep19,
  d: typeof __dep20,
  g: typeof __dep21;

interface QuickGameCountryRule {
  name: string;
  uiName: string;
  uiTooltip?: string;
}

interface QuickGameRules {
  getMultiplayerColors(): Map<string, { asHexString(): string }>;
  getMultiplayerCountries(): QuickGameCountryRule[];
}

interface QuickGameQueueOptions {
  colorId: number;
  countryId: number;
  ranked: boolean;
  type: LadderQueueType;
}

interface QuickGamePartyMember {
  name: string;
  ready: boolean;
}

interface QuickGamePartyState {
  partyId: string | undefined;
  members: QuickGamePartyMember[];
  status: __dep12.PartyStatus;
}

interface QuickGameScreenParams {
  messages: ChatDisplayMessage[];
}

interface QuickGamePendingInvite {
  from: string;
  timeoutId: ReturnType<typeof setTimeout>;
}

type QuickGameErrorHandler = InstanceType<typeof import('../../../../ErrorHandler').ErrorHandler>;
type QuickGameLocalPrefs = InstanceType<typeof import('../../../../LocalPrefs').LocalPrefs>;
type QuickGameMessageBoxApi = InstanceType<typeof import('../../../component/MessageBoxApi').MessageBoxApi>;
type QuickGameRootController = InstanceType<typeof import('../../RootController').RootController>;
type QuickGameSound = InstanceType<typeof import('../../../../engine/sound/Sound').Sound>;
const QuickGameHtmlView = __dep3.HtmlViewComponent;
const PartyInviteHtmlView = __dep3.HtmlViewComponent;

enum QuickGameQueueState {
  None = 0,
  Initializing = 1,
  WaitingForMatch = 2,
  WaitingForStartTimer = 3,
  WaitingForGameStart = 4,
}
(function (e) {
  i = e;
})(__dep0);
(function (e) {
  n = e;
})(__dep1);
(function (e) {
  a = e;
})(__dep2);
(function (e) {
  o = e;
})(__dep3);
(function (e) {
  y = e;
})(__dep4);
(function (e) {
  r = e;
})(__dep5);
(function (e) {
  T = e;
})(__dep6);
(function (e) {
  v = e;
})(__dep7);
(function (e) {
  l = e;
})(__dep8);
(function (e) {
  b = e;
})(__dep9);
(function (e) {
  S = e;
})(__dep10);
(function (e) {
  w = e;
})(__dep11);
(function (e) {
  E = e;
})(__dep12);
(function (e) {
  s = e;
})(__dep13);
(function (e) {
  c = e;
})(__dep14);
(function (e) {
  h = e;
})(__dep15);
(function (e) {
  C = e;
})(__dep16);
(function (e) {
  u = e;
})(__dep17);
(function (e) {
  x = e;
})(__dep18);
(function (e) {
  O = e;
})(__dep19);
(function (e) {
  d = e;
})(__dep20);
(function (e) {
  g = e;
})(__dep21);
const A = QuickGameQueueState;
class p extends r.MainMenuScreen<MainMenuScreenController> {
    title: string;
    musicType: number;
    unrankedEnabled: boolean;
    engineVersion: string;
    engineModHash: number;
    clientLocale: string;
    rules: QuickGameRules;
    wolService: WolService;
    wolCon: WolConnection;
    wladderService: WLadderService;
    serverRegions: ServerRegions;
    rootController: QuickGameRootController;
    messageBoxApi: QuickGameMessageBoxApi;
    uiScene: GuiScene;
    jsxRenderer: GuiJsxRenderer;
    strings: MainMenuStrings;
    localPrefs: QuickGameLocalPrefs;
    sound: QuickGameSound;
    errorHandler: QuickGameErrorHandler;
    partySize: number;
    partyState: QuickGamePartyState;
    userHasDeclinedInvitesFrom: Set<string>;
    availableQueueTypes: LadderQueueType[];
    playButtonFlashing: boolean;
    noInvites: boolean;
    disposables: InstanceType<typeof __dep7.CompositeDisposable>;
    queueState!: QuickGameQueueState;
    queueOpts!: QuickGameQueueOptions;
    wolConfig!: WolConfig;
    form: HtmlReactElement<QuickGameFormProps> | undefined;
    chatUi: ChatUi | undefined;
    playerProfile: PlayerProfile | undefined;
    quickMatchChannelName: string | undefined;
    countdownSeconds: number | undefined;
    gameStartTimeoutId: ReturnType<typeof setTimeout> | undefined;
    countdownIntervalId: ReturnType<typeof setInterval> | undefined;
    updateStatsIntervalId: ReturnType<typeof setInterval> | undefined;
    availQueueRefreshIntervalId: ReturnType<typeof setInterval> | undefined;
    refreshProfileTask: Task<void> | undefined;
    prePartyQueueType: LadderQueueType | undefined;
    pendingInvite: QuickGamePendingInvite | undefined;
    inviteDialog: GuiSceneObject | undefined;
    handleChatMessage: (message: ChatDisplayMessage & { from: string }) => void;
    handleLeaveChannel: (event: WolChannelEvent) => Promise<void>;
    handleGameStart: (event: WolGameStart) => Promise<void>;
    onWolClose: () => void;
    onWolConLost: (event: CloseEvent) => void;
    handlePartyUpdate: (message: string) => void;

    constructor(
      e: boolean,
      t: string,
      i: number,
      r: string,
      s: QuickGameRules,
      a: WolService,
      n: WolConnection,
      o: WLadderService,
      l: ServerRegions,
      c: QuickGameRootController,
      h: QuickGameMessageBoxApi,
      u: GuiScene,
      d: GuiJsxRenderer,
      g: MainMenuStrings,
      p: QuickGameLocalPrefs,
      m: QuickGameSound,
      f: QuickGameErrorHandler,
    ) {
      (super(),
        (this.unrankedEnabled = e),
        (this.engineVersion = t),
        (this.engineModHash = i),
        (this.clientLocale = r),
        (this.rules = s),
        (this.wolService = a),
        (this.wolCon = n),
        (this.wladderService = o),
        (this.serverRegions = l),
        (this.rootController = c),
        (this.messageBoxApi = h),
        (this.uiScene = u),
        (this.jsxRenderer = d),
        (this.strings = g),
        (this.localPrefs = p),
        (this.sound = m),
        (this.errorHandler = f),
        (this.title = this.strings.get('GUI:WolMatch')),
        (this.musicType = y.MusicType.NormalShuffle),
        (this.partySize = 1),
        (this.partyState = this.getInitialPartyState()),
        (this.userHasDeclinedInvitesFrom = new Set()),
        (this.availableQueueTypes = Object.values(C.LadderQueueType)),
        (this.playButtonFlashing = !1),
        (this.noInvites = !1),
        (this.disposables = new v.CompositeDisposable()),
        (this.handleChatMessage = (i) => {
          if (i.text.startsWith(x.RPL_QUEUE_LIST + ' ') && this.queueState === A.None) {
            let e = i.text.split(' ').slice(1).join(' '),
              t = e
                .split(',')
                .filter((queueType): queueType is LadderQueueType =>
                  (Object.values(C.LadderQueueType) as string[]).includes(queueType),
                );
            ((this.availableQueueTypes = t),
              !t.includes(this.queueOpts.type) &&
                t.length &&
                ((this.queueOpts.type = t[0]), this.form && this.requestPlayerProfileRefresh()),
              this.form?.applyOptions((e) => {
                ((e.enabledTypes = t), (e.type = this.queueOpts.type));
              }));
          }
          if (this.queueState !== A.None && i.from === this.wolConfig.getQuickMatchBotName())
            if (
              [x.RPL_WORKING, x.RPL_BAD_VERS, x.RPL_BAD_HASH, x.RPL_MODE_UNAVAIL, x.RPL_RATE_LIMITED].includes(i.text)
            ) {
              if (this.queueState === A.Initializing) {
                if (i.text === x.RPL_WORKING) this.updateQueueState(A.WaitingForMatch);
                else if (i.text === x.RPL_BAD_VERS) {
                  requestOnlineClientUpdate(this.messageBoxApi, this.strings);
                } else {
                  let e,
                    t = !0;
                  (i.text === x.RPL_BAD_HASH
                    ? (e = this.strings.get('TXT_MISMATCH'))
                    : i.text === x.RPL_MODE_UNAVAIL
                      ? ((e = this.strings.get('WOL:MatchModeUnavail')), (t = !1))
                      : i.text === x.RPL_RATE_LIMITED
                        ? ((e = this.strings.get('WOL:MatchQueueJoinRateLimit')), (t = !1))
                        : (e = this.strings.get('WOL:MatchBadParameters')),
                    t || this.leaveQueue(),
                    this.handleError(i.text, e, {
                      fatal: t,
                    }));
                }
              } else console.warn(`Unexpected reply "${i.text}" from match bot (qs: ${A[this.queueState]})`);
            } else if (i.text.startsWith(x.RPL_MATCHED + ' '))
              this.queueState === A.WaitingForMatch
                ? (this.sound.play(b.SoundKey.PlayerJoined, S.ChannelType.Ui),
                  (t = i.text.split(' ')[1]),
                  (this.countdownSeconds = Number(t)),
                  this.updateQueueState(A.WaitingForStartTimer))
                : console.warn(`Unexpected reply "${i.text}" from match bot (qs: ${A[this.queueState]})`);
            else if (i.text === x.RPL_REQUEUE)
              [A.WaitingForGameStart, A.WaitingForStartTimer].includes(this.queueState) &&
                (console.log('A player left. Returned to queue.'), this.updateQueueState(A.WaitingForMatch));
            else if (i.text === x.RPL_REMOVED_FROM_QUEUE)
              (this.quickMatchChannelName &&
                (this.wolCon.leaveChannel(this.quickMatchChannelName), (this.quickMatchChannelName = void 0)),
                this.updateQueueState(A.None),
                this.partyState.partyId &&
                  ((this.partyState.status = E.PartyStatus.Idle),
                  this.partyState.members.forEach((e) => (e.ready = !1)),
                  (this.playButtonFlashing = !1),
                  this.updatePartyUI()));
            else if (i.text.startsWith(x.RPL_STATS + ' ') && this.queueState === A.WaitingForMatch)
              if (this.isWaitingForTeammate()) this.updateSidebarText(this.strings.get('GUI:WaitingForTeammate'));
              else {
                let e = i.text.split(' ').slice(1).join(' ');
                const [, averageWaitSecondsText] = e.split(','),
                  averageWaitSeconds = '-1' !== averageWaitSecondsText ? Number(averageWaitSecondsText) : void 0;
                this.updateSidebarText(
                  this.strings.get('TXT_SEARCHING_FOR', this.queueOpts.type) +
                    '\n\n' +
                    this.strings.get('WOL:MatchAvgWaitTime') +
                    '\n' +
                    (void 0 !== averageWaitSeconds && averageWaitSeconds < 3600
                      ? this.strings.get(
                          'WOL:MatchAvgWaitTimeMinutes',
                          averageWaitSeconds < 60 ? '<1' : '~' + Math.ceil(averageWaitSeconds / 60),
                        )
                      : this.strings.get('WOL:MatchAvgWaitTimeUnavail')),
                );
              }
        }),
        (this.handleLeaveChannel = async (e) => {
          e.user.name === this.wolCon.getCurrentUser() &&
            e.channel === this.quickMatchChannelName &&
            ((this.quickMatchChannelName = void 0),
            this.queueState !== A.None && (this.updateQueueState(A.None), this.wolCon.close()));
        }),
        (this.handleGameStart = async (e) => {
          if (this.queueState === A.WaitingForGameStart || this.queueState === A.WaitingForStartTimer)
            try {
              const currentUser = this.wolCon.getCurrentUser();
              if (void 0 === currentUser) throw new Error('User should be logged in');
              this.updateQueueState(A.None);
              const returnRoute = new w.MainMenuRoute<typeof T.ScreenType.Login, { afterLogin(messages: ChatDisplayMessage[]): unknown }>(
                T.ScreenType.Login,
                {
                  afterLogin: (messages) =>
                    new w.MainMenuRoute<typeof T.ScreenType.QuickGame, QuickGameScreenParams>(T.ScreenType.QuickGame, {
                      messages,
                    }),
                },
              );
              (this.form || (await this.controller?.popScreen()),
                this.rootController.joinGame(e.gameId, e.timestamp, e.gservUrl, currentUser, !0, !1, returnRoute));
            } catch (error) {
              if ((this.leaveQueue(), !this.wolCon.isOpen())) return;
              this.handleError(error, this.strings.get('WOL:MatchTimeout'), {
                fatal: !1,
              });
            }
        }),
        (this.onWolClose = () => {
          this.updateQueueState(A.None);
        }),
        (this.onWolConLost = (e) => {
          this.handleError(e, this.strings.get('TXT_YOURE_DISCON'), {
            fatal: !0,
          });
        }),
        (this.handlePartyUpdate = (message) => {
          const fields = message.split(' ');
          const code = fields[0];
          if (code === O.RPL_PARTY_INVITE) {
            const inviter = fields[1];
            console.log('Party invite received from ' + inviter);
            if (inviter)
              return this.queueState !== A.None
                ? (this.wolCon.partyDecline(inviter),
                  void console.warn(`Ignoring party invite from ${inviter}: currently in queue`))
                : void (this.partyState.partyId
                    ? console.warn(`Ignoring party invite from ${inviter}: already in a party`)
                    : this.showInviteDialog(inviter));
            console.warn('Party invite received but inviter name is missing');
          } else if (code === O.RPL_PARTY_UPDATE) {
            const partyId = fields[1];
            const partyMembers = fields[2]?.split(',') ?? [];
            const partyStatus = fields[3] === E.PartyStatus.Queued ? E.PartyStatus.Queued : E.PartyStatus.Idle;
            const leaderReady = fields[4] === '1';
            const teammateReady = fields[5] === '1';
            const members = partyMembers.map((name, index) => ({
              name,
              ready: index === 0 ? leaderReady : teammateReady,
            }));
            const currentUser = this.wolCon.getCurrentUser();
            if (currentUser !== undefined) {
              const currentUserIndex = partyMembers.indexOf(currentUser);
              const currentUserReady = members[currentUserIndex]?.ready ?? !1;
              const teammateWantsToStart =
                (members[1 - currentUserIndex]?.ready ?? !1) && !currentUserReady && partyStatus !== E.PartyStatus.Queued;
              teammateWantsToStart &&
                !this.playButtonFlashing &&
                (this.chatUi?.addSystemMessage(this.strings.get('GUI:TeammateWantsToStart')),
                this.sound.play(b.SoundKey.ReadyCheck, S.ChannelType.Ui));
              this.playButtonFlashing = teammateWantsToStart;
              this.partyState = {
                partyId,
                members,
                status: partyStatus,
              };
              const wasNotInTeam = this.partySize !== 2;
              this.partySize = partyMembers.length;
              this.partySize === 2 &&
                this.queueOpts.type !== C.LadderQueueType.Team2v2 &&
                (wasNotInTeam && this.savePrePartyQueueType(), (this.queueOpts.type = C.LadderQueueType.Team2v2));
              this.updatePartyUI();
              this.queueState === A.WaitingForMatch &&
                this.updateSidebarText(
                  this.isWaitingForTeammate()
                    ? this.strings.get('GUI:WaitingForTeammate')
                    : this.strings.get('TXT_SEARCHING_FOR', this.queueOpts.type),
                );
            }
          } else if (code === O.RPL_PARTY_LEFT) {
            const leavingMember = fields[1];
            (this.leaveQueue(), this.restorePrePartyQueueType(), this.resetPartyState(), this.updatePartyUI());
            const currentUser = this.wolCon.getCurrentUser();
            currentUser &&
              (leavingMember === currentUser
                ? this.chatUi?.addSystemMessage(this.strings.get('GUI:PartyLeft'))
                : leavingMember &&
                  (this.chatUi?.addSystemMessage(this.strings.get('GUI:PartyMemberLeft', formatDisplayNickname(leavingMember))),
                  this.messageBoxApi.show(this.strings.get('GUI:PartyDisbanded'), this.strings.get('GUI:OK'))));
          } else if (code === O.RPL_PARTY_INVITE_DECLINED) {
            this.chatUi?.addSystemMessage(this.strings.get('GUI:PartyInviteDeclinedBy', formatDisplayNickname(fields[1])));
          } else if (code === O.RPL_PARTY_INVITE_EXPIRED) {
            this.chatUi?.addSystemMessage(this.strings.get('GUI:PartyInviteExpired'));
          } else if (code === O.RPL_PARTY_INVITE_SENT) {
            this.chatUi?.addSystemMessage(this.strings.get('GUI:PartyInviteSent', formatDisplayNickname(fields[1])));
          } else if (code === O.RPL_PARTY_FORMED) {
            (this.chatUi?.addSystemMessage(this.strings.get('GUI:PartyFormedWith', formatDisplayNickname(fields[1]))),
              this.sound.play(b.SoundKey.PartyFormed, S.ChannelType.Ui));
          } else if (code === O.RPL_PARTY_INVITE_PREVENTION) {
            fields[2] === '1' && this.chatUi?.addSystemMessage(this.strings.get('GUI:PartyInvitePreventionEnabled', formatDisplayNickname(fields[1])));
          } else if (code === O.RPL_PARTY_INVITE_ERROR) {
            const errorCode = fields[1];
            const user = formatDisplayNickname(fields[2]);
            switch (errorCode) {
              case O.ERR_TARGET_IN_PARTY:
                this.chatUi?.addSystemMessage(this.strings.get('GUI:PartyInviteAlreadyInParty', user));
                break;
              case O.ERR_TARGET_IN_QUEUE:
                this.chatUi?.addSystemMessage(this.strings.get('GUI:PartyInviteInQueue', user));
                break;
              case O.ERR_INVITER_IN_PARTY:
              case O.ERR_ACCEPTER_IN_PARTY:
                this.chatUi?.addSystemMessage(this.strings.get('GUI:PartyInviteYouInParty'));
                break;
              case O.ERR_INVITE_PREVENTED:
                this.chatUi?.addSystemMessage(this.strings.get('GUI:PartyInvitePrevented', user));
                break;
              case O.ERR_TARGET_NO_INVITES:
                this.chatUi?.addSystemMessage(this.strings.get('GUI:PartyInviteNoInvites', user));
                break;
              case O.ERR_INVITE_ALREADY_PENDING:
                this.chatUi?.addSystemMessage(this.strings.get('GUI:PartyInviteAlreadyPending', user));
                break;
              case O.ERR_NO_INVITE:
                this.chatUi?.addSystemMessage(this.strings.get('GUI:PartyInviteNoInvite'));
                break;
              case O.ERR_TARGET_NOT_IN_QUICK_MATCH:
                this.chatUi?.addSystemMessage(this.strings.get('GUI:PartyInviteNotInQuickMatch', user));
                break;
              case O.ERR_TARGET_SELF:
                this.chatUi?.addSystemMessage(this.strings.get('GUI:PartyInviteTargetSelf'));
                break;
              case O.ERR_INVITER_FRESH_ACCOUNT:
                this.chatUi?.addSystemMessage(this.strings.get('GUI:PartyInviteInviterFreshAccount'));
                break;
              default:
                this.chatUi?.addSystemMessage(this.strings.get('GUI:PartyInviteFailed', user));
            }
          }
        }));
    }
    async onEnter(params: QuickGameScreenParams): Promise<void> {
      (this.updateQueueState(A.None), this.resetPartyState());
      const savedCountryId = this.localPrefs.getItem(c.StorageKey.LastPlayerCountry);
      const savedColorId = this.localPrefs.getItem(c.StorageKey.LastPlayerColor);
      const savedRanked = this.localPrefs.getItem(c.StorageKey.LastQueueRanked);
      const savedQueueType = this.localPrefs.getItem(c.StorageKey.LastQueueType);
      const savedNoInvites = this.localPrefs.getItem(c.StorageKey.PartyNoInvites);
      this.noInvites = savedNoInvites === '1';
      const countryId =
        savedCountryId !== undefined && Number(savedCountryId) < this.getAvailablePlayerCountries().length
          ? Number(savedCountryId)
          : l.RANDOM_COUNTRY_ID;
      const colorId =
        savedColorId !== undefined && Number(savedColorId) < this.getAvailablePlayerColors().length
          ? Number(savedColorId)
          : l.RANDOM_COLOR_ID;
      const ranked = savedRanked === undefined || !this.unrankedEnabled || Boolean(Number(savedRanked));
      const queueType =
        savedQueueType !== undefined && (Object.values(C.LadderQueueType) as string[]).includes(savedQueueType)
          ? (savedQueueType as LadderQueueType)
          : C.LadderQueueType.Solo1v1;
      this.queueOpts = {
        type: queueType,
        ranked,
        countryId,
        colorId,
      };
      this.playerProfile = void 0;
      this.controller!.toggleMainVideo(!1);
      if (this.wolService.isConnected() && this.wolCon.getCurrentUser()) {
        this.wolConfig = this.wolService.getConfig();
        this.wolCon.onClose.subscribe(this.onWolClose);
        this.disposables.add(() => this.wolCon.onClose.unsubscribe(this.onWolClose));
        this.wolService.onWolConnectionLost.subscribe(this.onWolConLost);
        this.disposables.add(() => this.wolService.onWolConnectionLost.unsubscribe(this.onWolConLost));
        this.wolCon.onChatMessage.subscribe(this.handleChatMessage);
        this.disposables.add(() => this.wolCon.onChatMessage.unsubscribe(this.handleChatMessage));
        this.wolCon.onLeaveChannel.subscribe(this.handleLeaveChannel);
        this.disposables.add(() => this.wolCon.onLeaveChannel.unsubscribe(this.handleLeaveChannel));
        this.wolCon.onGameStart.subscribe(this.handleGameStart);
        this.disposables.add(() => this.wolCon.onGameStart.unsubscribe(this.handleGameStart));
        this.wolCon.onPartyUpdate.subscribe(this.handlePartyUpdate);
        this.disposables.add(() => this.wolCon.onPartyUpdate.unsubscribe(this.handlePartyUpdate));
        this.disposables.add(() => this.resetPartyState());
        this.wolCon.partyStatus();
        this.wolCon.partyNoInvites(this.noInvites);
        const messages = params.messages;
        this.chatUi = new d.ChatUi(
          messages,
          (chatProps) => {
            this.form?.applyOptions((formOptions) => {
              formOptions.chatProps = {
                ...formOptions.chatProps,
                ...chatProps,
                inviteToTeamDisabled: formOptions.chatProps.inviteToTeamDisabled,
              };
            });
          },
          this.wolConfig,
          this.wolCon,
          this.wolService,
          this.wladderService,
          this.strings,
          this.sound,
        );
        this.disposables.add(this.chatUi, () => (this.chatUi = void 0));
        this.refreshSidebarButtons();
        this.initView();
        this.updatePartyUI();
        this.requestPlayerProfileRefresh();
        this.wolCon.privmsg([this.wolConfig.getQuickMatchBotName()], x.REQ_LIST_QUEUES);
        this.updateStatsIntervalId = setInterval(() => {
          this.wolCon.privmsg([this.wolConfig.getQuickMatchBotName()], x.REQ_LIST_QUEUES);
        }, 3e4);
        const cancellationSource = new n.CancellationTokenSource();
        this.disposables.add(() => cancellationSource.cancel());
        try {
          await this.chatUi.loadChannel(cancellationSource.token);
        } catch (error) {
          let message = this.strings.get(
            IrcConnection.isConnectionUnavailableError(error) ? 'TS:ConnectFailed' : 'WOL:MatchBadParameters',
          );
          let isKnownChannelError = false;
          if (error instanceof u.WolError) {
            const channelErrorMessages = new Map<number, string>()
              .set(u.WolError.Code.NoSuchChannel, 'WOL:ChannelJoinFailure')
              .set(u.WolError.Code.BadChannelPass, 'TXT_BADPASS')
              .set(u.WolError.Code.ChannelFull, 'TXT_CHANNEL_FULL')
              .set(u.WolError.Code.BannedFromChannel, 'TXT_JOINBAN');
            const messageKey = channelErrorMessages.get(error.code);
            if (messageKey) {
              message = this.strings.get(messageKey);
              isKnownChannelError = true;
            }
          }
          if (!isKnownChannelError) {
            reportProtocolIncident(error, {
              eventType: 'queue_protocol_error',
              service: 'wol',
              stage: 'quick_game_lobby_join',
              diagnostics: this.wolCon.getProtocolDiagnostics(),
              ...(error instanceof u.WolError ? { applicationErrorCode: error.code } : {}),
            });
          }
          messages.push({
            text: message,
          });
          return;
        }
      } else
        this.controller!.goToScreen(T.ScreenType.Login, {
          afterLogin: (messages: ChatDisplayMessage[]) =>
            new w.MainMenuRoute<typeof T.ScreenType.QuickGame, QuickGameScreenParams>(T.ScreenType.QuickGame, {
              messages,
            }),
        });
    }
    resetPartyState() {
      ((this.partyState = this.getInitialPartyState()),
        (this.partySize = 1),
        (this.playButtonFlashing = !1),
        (this.prePartyQueueType = void 0));
    }
    isWaitingForTeammate() {
      return !!this.partyState.partyId && 2 === this.partySize && !this.partyState.members.every((e) => e.ready);
    }
    savePrePartyQueueType() {
      this.queueOpts.type !== C.LadderQueueType.Team2v2 && (this.prePartyQueueType = this.queueOpts.type);
    }
    restorePrePartyQueueType(): void {
      const queueType = this.prePartyQueueType;
      if (queueType !== void 0) {
        this.queueOpts.type = queueType;
        this.form?.applyOptions((options) => (options.type = queueType));
        this.prePartyQueueType = void 0;
      }
    }
    getInitialPartyState() {
      return {
        partyId: void 0,
        members: [],
        status: E.PartyStatus.Idle,
      };
    }
    requestPlayerProfileRefresh(): void {
      (this.refreshProfileTask?.cancel(),
        (this.refreshProfileTask = new i.Task((e) => this.refreshPlayerProfile(this.queueOpts.type, e))),
        this.refreshProfileTask.start().catch((e) => {
          e instanceof n.OperationCanceledError || console.error(e);
        }));
    }
    refreshSidebarButtons(): void {
      (this.controller!.setSidebarButtons(
        [
          {
            label: this.strings.get('GUI:QuickMatchPlay'),
            tooltip: this.strings.get('GUI:FindAGame'),
            disabled: this.queueState !== A.None,
            flashing: this.playButtonFlashing,
            onClick: () => {
              this.availableQueueTypes.includes(this.queueOpts.type)
                ? setTimeout(() => this.joinQueue(), 0)
                : this.messageBoxApi.show(this.strings.get('WOL:MatchModeUnavail'), this.strings.get('GUI:OK'));
            },
          },
          ...(this.partyState.partyId
            ? [
                {
                  label: this.strings.get('GUI:LeaveParty'),
                  tooltip: this.strings.get('GUI:LeaveParty'),
                  onClick: () => {
                    this.wolCon.partyLeave();
                  },
                },
              ]
            : []),
          ...(this.wladderService.getUrl()
            ? [
                {
                  label: this.strings.get('GUI:ViewLadder'),
                  tooltip: this.strings.get('GUI:ViewTourLadder'),
                  onClick: () => {
                    this.controller?.pushScreen(T.ScreenType.Ladder, {
                      ladderType: C.getLadderTypeForQueueType(this.queueOpts.type),
                      highlightPlayer: this.playerProfile,
                    });
                  },
                },
              ]
            : []),
          ...(this.controller?.hasScreen(T.ScreenType.LadderRules)
            ? [
                {
                  label: this.strings.get('GUI:ViewRules'),
                  onClick: () => {
                    this.controller?.pushScreen(T.ScreenType.LadderRules);
                  },
                },
              ]
            : []),
          ...(1 < this.serverRegions.getSize()
            ? [
                {
                  label: this.strings.get('GUI:ChangeServer'),
                  tooltip: this.strings.get('STT:ChangeServer'),
                  onClick: () => {
                    (this.wolService.closeWolConnection(),
                      this.controller?.goToScreen(T.ScreenType.Login, {
                        clearCredentials: !0,
                        afterLogin: (messages: ChatDisplayMessage[]) =>
                          new w.MainMenuRoute<typeof T.ScreenType.QuickGame, QuickGameScreenParams>(T.ScreenType.QuickGame, {
                            messages,
                          }),
                      }));
                  },
                },
              ]
            : []),
          {
            label: this.queueState === A.None ? this.strings.get('GUI:Back') : this.strings.get('GUI:Cancel'),
            isBottom: !0,
            onClick: () => {
              this.queueState === A.None
                ? (this.wolService.closeWolConnection(), this.controller?.goToScreen(T.ScreenType.Home))
                : this.leaveQueue();
            },
          },
        ],
        !0,
      ),
        this.controller!.showSidebarButtons());
    }
    updateSidebarText(text: string): void {
      this.controller!.setSidebarMpContent({
        text,
      });
    }
    initView(): void {
      const formProps: QuickGameFormProps = {
            strings: this.strings,
            disabled: this.queueState !== A.None,
            countryUiNames: new Map<string, string>([
              [l.RANDOM_COUNTRY_NAME, l.RANDOM_COUNTRY_UI_NAME],
              ...this.getAvailablePlayerCountryRules().map((country) => [country.name, country.uiName] as [string, string]),
            ]),
            countryUiTooltips: new Map<string, string>([
              [l.RANDOM_COUNTRY_NAME, l.RANDOM_COUNTRY_UI_TOOLTIP],
              ...this.getAvailablePlayerCountryRules()
                .filter((country) => country.uiTooltip)
                .map((country) => [country.name, country.uiTooltip] as [string, string]),
            ]),
            availableTypes: Object.values(C.LadderQueueType) as LadderQueueType[],
            enabledTypes: this.availableQueueTypes,
            availableColors: [l.RANDOM_COLOR_NAME].concat(this.getAvailablePlayerColors()),
            availableCountries: [l.RANDOM_COUNTRY_NAME].concat(this.getAvailablePlayerCountries()),
            color: this.getColorNameById(this.queueOpts.colorId),
            country: this.getCountryNameById(this.queueOpts.countryId),
            type: this.queueOpts.type,
            ranked: this.queueOpts.ranked,
            unrankedEnabled: this.unrankedEnabled,
            playerName: this.wolCon.getCurrentUser() ?? '',
            playerProfile: this.playerProfile,
            chatProps: {
              ...this.chatUi!.getViewProps(),
              localUsername: this.chatUi!.getViewProps().localUsername as string,
              inviteToTeamDisabled: this.queueState !== A.None,
            },
            partyState: this.partyState.partyId ? this.partyState : void 0,
            partySize: this.partySize,
            noInvites: this.noInvites,
            onNoInvitesChange: (noInvites: boolean) => {
              ((this.noInvites = noInvites),
                this.form?.applyOptions((options) => (options.noInvites = noInvites)),
                this.localPrefs.setItem(c.StorageKey.PartyNoInvites, noInvites ? '1' : '0'),
                this.wolCon.partyNoInvites(noInvites));
            },
            onCountrySelect: (country: string) => {
              const countryId = this.getCountryIdByName(country);
              ((this.queueOpts.countryId = countryId),
                this.form?.applyOptions((options) => {
                  options.country = country;
                }),
                countryId !== l.RANDOM_COUNTRY_ID
                  ? this.localPrefs.setItem(c.StorageKey.LastPlayerCountry, String(countryId))
                  : this.localPrefs.removeItem(c.StorageKey.LastPlayerCountry));
            },
            onColorSelect: (color: string) => {
              const colorId = this.getColorIdByName(color);
              ((this.queueOpts.colorId = colorId),
                this.form?.applyOptions((options) => {
                  options.color = color;
                }),
                colorId !== l.RANDOM_COLOR_ID
                  ? this.localPrefs.setItem(c.StorageKey.LastPlayerColor, String(colorId))
                  : this.localPrefs.removeItem(c.StorageKey.LastPlayerColor));
            },
            onRankedChange: (ranked: boolean) => {
              ((this.queueOpts.ranked = ranked),
                this.form?.applyOptions((options) => (options.ranked = ranked)),
                this.localPrefs.setItem(c.StorageKey.LastQueueRanked, String(Number(ranked))));
            },
            onTypeChange: (queueType: LadderQueueType) => {
              const maxPartySize = C.teamSizes.get(queueType);
              if (maxPartySize !== void 0 && this.partySize > maxPartySize) return;
              this.queueOpts.type !== queueType &&
                ((this.queueOpts.type = queueType),
                (this.playerProfile = void 0),
                this.form?.applyOptions((options) => {
                  ((options.type = queueType), (options.playerProfile = void 0));
                }),
                this.localPrefs.setItem(c.StorageKey.LastQueueType, queueType),
                this.form && this.requestPlayerProfileRefresh());
            },
          };
      const [mainComponent] = this.jsxRenderer.render(
        a.jsx(QuickGameHtmlView, {
          width: '100%',
          height: '100%',
          component: s.QuickGameForm,
          innerRef: (form: HtmlReactElement<QuickGameFormProps>) => (this.form = form),
          props: formProps,
        }),
      );
      this.controller!.setMainComponent(mainComponent);
    }
    async refreshPlayerProfile(queueType: LadderQueueType, cancellation: CancellationToken): Promise<void> {
      if (!this.wladderService.getUrl()) return;
      const currentUser = this.wolCon.getCurrentUser();
      if (!currentUser) return;
      const ladderType = C.getLadderTypeForQueueType(queueType);
      const [profile] = await this.wladderService.listSearch(
        [currentUser],
        cancellation,
        ladderType,
        h.WLadderService.CURRENT_SEASON,
        this.clientLocale,
      );
      profile &&
        !cancellation.isCancelled() &&
        ((this.playerProfile = profile), this.form?.applyOptions((options) => (options.playerProfile = this.playerProfile)));
    }
    getAvailablePlayerCountryRules(): QuickGameCountryRule[] {
      return this.rules.getMultiplayerCountries();
    }
    getAvailablePlayerCountries(): string[] {
      return this.getAvailablePlayerCountryRules().map((e) => e.name);
    }
    getCountryNameById(countryId: number): string {
      return countryId === l.RANDOM_COUNTRY_ID ? l.RANDOM_COUNTRY_NAME : this.getAvailablePlayerCountries()[countryId];
    }
    getCountryIdByName(country: string): number {
      return country === l.RANDOM_COUNTRY_NAME ? l.RANDOM_COUNTRY_ID : this.getAvailablePlayerCountries().indexOf(country);
    }
    getAvailablePlayerColors(): string[] {
      return [...this.rules.getMultiplayerColors().values()].map((e) => e.asHexString());
    }
    getColorNameById(colorId: number): string {
      return colorId === l.RANDOM_COLOR_ID ? l.RANDOM_COLOR_NAME : this.getAvailablePlayerColors()[colorId];
    }
    getColorIdByName(color: string): number {
      if (color === l.RANDOM_COLOR_NAME) return l.RANDOM_COLOR_ID;
      const index = this.getAvailablePlayerColors().indexOf(color);
      if (index === -1) throw new Error(`Color ${color} not found in available player colors`);
      return index;
    }
    async joinQueue(): Promise<void> {
      if (this.queueState !== A.None) return;
      ((this.quickMatchChannelName = void 0),
        this.updateSidebarText(this.strings.get('WOL:RequestingMatch') + '...'),
        this.updateQueueState(A.Initializing));
      try {
        const channelName = `#Lob ${this.wolConfig.getQuickMatchChannelId(this.queueOpts.type)} 0`;
        await this.wolCon.joinChannel(channelName, this.wolConfig.getGlobalChannelPass());
        if (!this.isQueueState(A.Initializing)) return;
        this.quickMatchChannelName = channelName;
        const { countryId, colorId } = this.queueOpts;
        const request =
          x.REQ_MATCH +
          ' ' +
          [
            [x.TAG_COUNTRY, countryId],
            [x.TAG_COLOR, colorId],
            [x.TAG_VERSION, this.engineVersion],
            [x.TAG_MODHASH, this.engineModHash],
            [x.TAG_RANKED, Number(this.queueOpts.ranked)],
          ]
            .map((tag) => tag.join('='))
            .join(', ');
        this.wolCon.privmsg([this.wolConfig.getQuickMatchBotName()], request);
      } catch (error) {
        if (error instanceof u.WolError && error.code === u.WolError.Code.BadChannelPass) {
          this.handleError(error, this.strings.get('WOL:MatchModeUnavail'), {
            fatal: !1,
          });
        } else {
          reportProtocolIncident(error, {
            eventType: 'queue_protocol_error',
            service: 'wol',
            stage: 'quick_game_queue_join',
            diagnostics: this.wolCon.getProtocolDiagnostics(),
            ...(error instanceof u.WolError ? { applicationErrorCode: error.code } : {}),
            ...(this.quickMatchChannelName ? { context: { channel: this.quickMatchChannelName } } : {}),
          });
          this.handleError(
            error,
            this.strings.get(IrcConnection.isConnectionUnavailableError(error) ? 'TS:ConnectFailed' : 'WOL:MatchBadParameters'),
            {
              fatal: !0,
            },
          );
        }
      }
    }
    leaveQueue() {
      this.queueState !== A.None &&
        (this.updateQueueState(A.None),
        this.wolCon.isOpen() &&
          this.quickMatchChannelName &&
          (this.wolCon.leaveChannel(this.quickMatchChannelName), (this.quickMatchChannelName = void 0)));
    }
    isQueueState(state: QuickGameQueueState): boolean {
      return this.queueState === state;
    }
    updateQueueState(t: QuickGameQueueState): void {
      if (
        ((this.queueState = t),
        this.gameStartTimeoutId && (clearTimeout(this.gameStartTimeoutId), (this.gameStartTimeoutId = void 0)),
        this.countdownIntervalId && (clearInterval(this.countdownIntervalId), (this.countdownIntervalId = void 0)),
        this.updateStatsIntervalId &&
          (clearInterval(this.updateStatsIntervalId), (this.updateStatsIntervalId = void 0)),
        this.form &&
          (this.form.applyOptions((e) => {
            e.disabled = t !== A.None;
            e.chatProps = { ...e.chatProps, inviteToTeamDisabled: t !== A.None };
          }),
          this.refreshSidebarButtons()),
        t !== A.None)
      ) {
        (t === A.WaitingForGameStart &&
          (this.gameStartTimeoutId = setTimeout(async () => {
            (console.log('Timed out. Rejoining queue...'), this.leaveQueue(), this.wolCon.isOpen() && this.joinQueue());
          }, 1e4)),
          t === A.WaitingForStartTimer && (this.countdownIntervalId = setInterval(() => this.tickStartTimer(), 1e3)),
          t === A.WaitingForMatch && (this.updateStatsIntervalId = setInterval(() => this.requestStats(), 5e3)));
        let sidebarText: string | undefined;
        switch (t) {
          case A.WaitingForMatch:
            sidebarText = this.isWaitingForTeammate()
              ? this.strings.get('GUI:WaitingForTeammate')
              : this.strings.get('TXT_SEARCHING_FOR', this.queueOpts.type);
            break;
          case A.WaitingForStartTimer:
            sidebarText = this.strings.get('WOL:MatchStartSeconds', this.countdownSeconds);
            break;
          case A.WaitingForGameStart:
            sidebarText = this.strings.get('WOL:MatchGameStarting');
        }
        void 0 !== sidebarText && (this.updateSidebarText(sidebarText), console.log(sidebarText));
      } else this.updateSidebarText('');
    }
    async tickStartTimer() {
      if (void 0 === this.countdownSeconds) throw new Error('Game start countdown should be set by now');
      0 < this.countdownSeconds
        ? (this.countdownSeconds--,
          this.updateSidebarText(this.strings.get('WOL:MatchStartSeconds', this.countdownSeconds)),
          this.sound.play(b.SoundKey.QuickMatchTimer, S.ChannelType.Ui))
        : this.updateQueueState(A.WaitingForGameStart);
    }
    requestStats() {
      this.queueState === A.WaitingForMatch &&
        this.wolCon.privmsg([this.wolConfig.getQuickMatchBotName()], x.REQ_STATS);
    }
    async onUnstack(): Promise<void> {
      (this.refreshSidebarButtons(),
        this.initView(),
        this.wolService.isConnected() && this.wolCon.getCurrentUser()
          ? this.wolCon.privmsg([this.wolConfig.getQuickMatchBotName()], x.REQ_LIST_QUEUES)
          : this.controller!.goToScreen(T.ScreenType.Login, {
              afterLogin: (messages: ChatDisplayMessage[]) =>
                new w.MainMenuRoute<typeof T.ScreenType.QuickGame, QuickGameScreenParams>(T.ScreenType.QuickGame, {
                  messages,
                }),
            }),
        this.requestPlayerProfileRefresh(),
        this.updatePartyUI());
    }
    async onStack() {
      await this.unrender();
    }
    async onLeave() {
      (this.updateQueueState(A.None),
        this.refreshProfileTask && (this.refreshProfileTask.cancel(), (this.refreshProfileTask = void 0)),
        this.disposables.dispose(),
        this.wolCon.isOpen() && this.quickMatchChannelName && this.wolCon.leaveChannel(this.quickMatchChannelName),
        await this.unrender());
    }
    async unrender() {
      (this.availQueueRefreshIntervalId &&
        (clearInterval(this.availQueueRefreshIntervalId), (this.availQueueRefreshIntervalId = void 0)),
        (this.form = void 0),
        await this.controller!.hideSidebarButtons());
    }
    showInviteDialog(t: string): void {
      (this.pendingInvite && clearTimeout(this.pendingInvite.timeoutId), this.destroyInviteDialog());
      const showPreventionCheckbox = this.userHasDeclinedInvitesFrom.has(t);
      const i = () => {
        this.pendingInvite && (clearTimeout(this.pendingInvite.timeoutId), (this.pendingInvite = void 0));
      };
      const timeoutId = setTimeout(() => {
        ((this.pendingInvite = void 0), this.destroyInviteDialog());
      }, 3e4);
      ((this.pendingInvite = {
        from: t,
        timeoutId,
      }),
        this.sound.play(b.SoundKey.PartyInvite, S.ChannelType.Ui));
      const dialogProps: PartyInviteDialogProps = {
            inviterName: t,
            strings: this.strings,
            showPreventionCheckbox,
            viewport: this.uiScene.viewport,
            onAccept: () => {
              (i(),
                this.destroyInviteDialog(),
                this.leaveQueue(),
                this.userHasDeclinedInvitesFrom.delete(t),
                this.wolCon.partyAccept(t));
            },
            onDecline: (preventFutureInvites: boolean) => {
              (i(),
                this.destroyInviteDialog(),
                this.wolCon.partyDecline(t),
                this.userHasDeclinedInvitesFrom.add(t),
                preventFutureInvites && this.wolCon.partyPrevent(t, !0));
            },
          };
      const dialog = this.jsxRenderer.render(
        a.jsx(PartyInviteHtmlView, {
          component: g.PartyInviteDialog,
          props: dialogProps,
        }),
      )[0]!;
      ((this.inviteDialog = dialog),
        this.uiScene.add(dialog),
        this.disposables.add(
          dialog,
          () => this.uiScene.remove(dialog),
          () => (this.inviteDialog = void 0),
        ));
    }
    destroyInviteDialog() {
      this.inviteDialog && (this.inviteDialog.destroy(), (this.inviteDialog = void 0));
    }
    updatePartyUI() {
      (this.form &&
        this.form.applyOptions((e) => {
          ((e.partyState = this.partyState), (e.partySize = this.partySize), (e.type = this.queueOpts.type));
        }),
        this.refreshSidebarButtons());
    }
    handleError(e: unknown, t: string, { fatal: i }: { fatal: boolean }): void {
      (this.updateQueueState(A.None),
        this.errorHandler.handle(e, t, () => {
          i && (this.wolService.closeWolConnection(), this.controller?.goToScreen(T.ScreenType.Home));
        }));
    }
  }
__export_QuickGameScreen = p;
export { __export_QuickGameScreen as QuickGameScreen };
