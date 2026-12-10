import { escape as escapeRegExp } from '@puzzl/core/lib/regexp';
import * as Base64Module from '../util/Base64';
import * as EventModule from '../util/event';
import type { EventLike } from '../util/event';
import * as stringUtil from '../util/string';
import { ChatRecipientType, type ChatMessage } from './chat/ChatMessage';
import { FileNameEncoder } from './gameopt/FileNameEncoder';
import { Parser } from './gameopt/Parser';
import { IrcConnection, type IrcCommandReply, type IrcConnectOptions, type TransportKind } from './IrcConnection';
import { IrcProtocol } from './IrcProtocol';
import { dedupeLobbyUsers } from './lobbyUserList';
import type { ProtocolConnectionDiagnostics } from './ProtocolDiagnostics';
import { MATCH_BOT_NAME } from './WolConfig';
import { WolError } from './WolError';
import { WolMessageFormatError } from './WolMessageFormatError';
import { WolGameReport } from './WolGameReport';
import { WolLocale } from './WolLocale';
import * as codes from './wolCodes';

const EventDispatcher: typeof EventModule.EventDispatcher = EventModule.EventDispatcher;
const Base64: {
  encode(value: string): string;
} = Base64Module.Base64;
const utf16ToBinaryString: (value: string) => string = stringUtil.utf16ToBinaryString;
const GSERV_THREE_FIELD_CAPABILITY = 'gserv3';

type LoggerLike = ConstructorParameters<typeof IrcConnection>[1] & {
  warn(...args: unknown[]): void;
};

export enum WolHasMapStatus {
  NoMap = 0,
  HasMap = 1,
  MapTransfer = 2,
}

export interface WolUser {
  name: string;
  operator?: boolean;
  inGame?: boolean;
  fresh?: boolean;
  ping?: number;
}

export interface WolChannelEvent {
  type: 'join' | 'leave';
  user: WolUser;
  channel: string;
}

export interface WolGameStart {
  gameId: string;
  timestamp: number;
  gservUrl: string;
}

export interface WolGameServer {
  id: string;
  url: string;
  displayName?: string;
}

export interface WolGameOpt {
  user: string;
  target: string;
  opt: string;
}

export interface WolTransportOpenInfo {
  service: 'wol';
  kind: TransportKind;
  url: string;
}

export interface WolChannelUsers {
  channelName: string;
  users: WolUser[];
}

export interface WolLoginQueueUpdate {
  position: number;
  avgWaitSeconds: number;
}

export interface WolGameListEntry {
  hostName: string;
  hostPing: number;
  hostMuted: boolean;
  name: string;
  description: string;
  modHash: number;
  modName?: string;
  tournament: boolean;
  humanPlayers: number;
  aiPlayers: number;
  maxPlayers: number;
  observers: number;
  observable: boolean;
  mapName: string;
  passLocked: boolean;
  resLocked: boolean;
}

export class WolConnection {
  static MAX_ROOM_DESC_LEN = 64;
  static CHAN_OP_PREFIX = '@';

  private currentChannels = new Set<string>();
  private lastChannelOpts = new Map<string, string | undefined>();
  private pendingChannelUsers = new Map<string, WolUser[]>();
  private currentUser?: string;
  private serverName?: string;
  private currentGameChannel?: string;

  private _onLoginQueueUpdate = new EventDispatcher<WolLoginQueueUpdate>();
  private _onChatMessage = new EventDispatcher<ChatMessage>();
  private _onJoinChannel = new EventDispatcher<WolChannelEvent>();
  private _onLeaveChannel = new EventDispatcher<WolChannelEvent>();
  private _onGameStart = new EventDispatcher<WolGameStart>();
  private _onGameOpt = new EventDispatcher<WolGameOpt>();
  private _onGameMode = new EventDispatcher<number>();
  private _onGameServer = new EventDispatcher<WolGameServer>();
  private _onChannelUsers = new EventDispatcher<WolChannelUsers>();
  private _onGameReport = new EventDispatcher<WolGameReport>();
  private _onPartyUpdate = new EventDispatcher<string>();

  get onError() {
    return this.con.onError;
  }

  get onClose() {
    return this.con.onClose;
  }

  get onLoginQueueUpdate(): EventLike<WolLoginQueueUpdate> {
    return this._onLoginQueueUpdate.asEvent();
  }

  get onChatMessage(): EventLike<ChatMessage> {
    return this._onChatMessage.asEvent();
  }

  get onJoinChannel(): EventLike<WolChannelEvent> {
    return this._onJoinChannel.asEvent();
  }

  get onLeaveChannel(): EventLike<WolChannelEvent> {
    return this._onLeaveChannel.asEvent();
  }

  get onGameStart(): EventLike<WolGameStart> {
    return this._onGameStart.asEvent();
  }

  get onGameOpt(): EventLike<WolGameOpt> {
    return this._onGameOpt.asEvent();
  }

  get onGameMode(): EventLike<number> {
    return this._onGameMode.asEvent();
  }

  get onGameServer(): EventLike<WolGameServer> {
    return this._onGameServer.asEvent();
  }

  get onChannelUsers(): EventLike<WolChannelUsers> {
    return this._onChannelUsers.asEvent();
  }

  get onGameReport(): EventLike<WolGameReport> {
    return this._onGameReport.asEvent();
  }

  get onPartyUpdate(): EventLike<string> {
    return this._onPartyUpdate.asEvent();
  }

  static factory(logger: LoggerLike, onTransportOpen?: (info: WolTransportOpenInfo) => void): WolConnection {
    return new this(
      new IrcConnection(
        {
          service: 'wol',
          mode: 'text',
          logFilter: (message) =>
            message
              .replace(/((^|\n)(apgar|pass)) ([^ \n]+)/gi, '$1 <redacted>')
              .replace(/^(join [^ ]+) ([^ ]+)/gi, '$1 <redacted>')
              .replace(/^(joingame (([^ ]+ ){2}|([^ ]+ ){8}))([^ ]+)$/gi, '$1<redacted>')
              .replace(/^((privmsg|page|notice) ([^ ]+ )+):(.+)\r?\n?$/i, (value, prefix, _command, recipients) =>
                recipients === MATCH_BOT_NAME + ' ' ? value : prefix + ':<redacted>',
              )
              .replace(/^(:([^ ]+) (privmsg|page|notice) ([^ ]+ )+):(.+)\r?\n?$/i, (value, prefix, from) =>
                from.startsWith(MATCH_BOT_NAME + '!') ? value : prefix + ':<redacted>',
              ),
          onTransportOpen: onTransportOpen
            ? ({ kind, url }) =>
                onTransportOpen({
                  service: 'wol',
                  kind,
                  url,
                })
            : void 0,
        },
        logger,
      ),
      logger,
    );
  }

  private handleMessage = (message: string | Uint8Array): void => {
    if (typeof message !== 'string') return;
    try {
      this.dispatchMessage(message);
    } catch (error) {
      // Only an unparseable line from the peer is contained. Anything a command handler
      // or one of its subscribers throws is a client-side defect and keeps propagating,
      // so it still surfaces as an uncaught error instead of a downgraded warning.
      if (!(error instanceof WolMessageFormatError)) throw error;
      this.dropMalformedMessage(error);
    }
  };

  private dropMalformedMessage(error: WolMessageFormatError): void {
    this.logger.warn(`Dropped WOL ${error.command} message: ${error.message}`);
    window.__ra2webClientIncidentReporter?.reportProtocolWarning?.(
      'Dropped malformed WOL message',
      error.command,
      { command: error.command, raw: error.raw, reason: error.message },
    );
  }

  private dispatchMessage(message: string): void {
    const parts = message.split(' ');
    const command = parts[1]?.toLowerCase();
    const code = Number(parts[1]);

    if (parts[0].toLowerCase() === 'ping') this.con.sendMessage('PONG' + (parts[1] ? ' ' + parts[1] : ''));
    else if (command === 'privmsg') this.handlePrivMsg(message);
    else if (command === 'page' || command === 'notice') this.handlePageOrNotice(message);
    else if (command === 'join') this.handleJoin(message);
    else if (command === 'joingame') this.handleJoingame(message);
    else if (command === 'part') this.handlePart(message);
    else if (command === 'kick') this.handleKick(message);
    else if (command === 'gameopt') this.handleGameOpt(message);
    else if (command === 'mode') this.handleMode(message);
    else if (command === 'startg') this.handleStartGame(message);
    else if (command === 'gserv') this.handleGserv(message);
    else if (!Number.isNaN(code)) {
      const reply: IrcCommandReply = {
        raw: message,
        code,
        params: parts.slice(2),
        time: Date.now(),
      };
      if (code === codes.RPL_LOGIN_QUEUE) this.handleLoginQueueUpdate(reply);
      else if (code === codes.RPL_NAMREPLY) this.handleNamReply(reply);
      else if (code === codes.RPL_ENDOFNAMES) this.handleEndOfNames(reply);
      else if (code === codes.RPL_GAME_REPORT) this.handleGameReport(reply);
      else if (code === codes.RPL_PARTY_UPDATE) this.handlePartyUpdate(message);
      else this.handleIrcError(message);
    }
  }

  private handleClose = (): void => {
    this.con.onClose.unsubscribe(this.handleClose);
    this.currentUser = undefined;
    this.currentGameChannel = undefined;
    this.currentChannels.clear();
    this.pendingChannelUsers.clear();
    this.con.onMessage.unsubscribe(this.handleMessage);
  };

  constructor(
    private con: IrcConnection,
    private logger: LoggerLike,
  ) {}

  getCurrentUser(): string | undefined {
    return this.currentUser;
  }

  getCurrentChannels(): string[] {
    return [...this.currentChannels];
  }

  getCurrentGameChannel(): string | undefined {
    return this.currentGameChannel;
  }

  isInChannel(channelName: string): boolean {
    return this.currentChannels.has(channelName);
  }

  getServerName(): string | undefined {
    return this.serverName;
  }

  async connect(url: string, options?: IrcConnectOptions): Promise<void> {
    this.handleClose();
    this.con.onMessage.subscribe(this.handleMessage);
    this.con.onClose.subscribe(this.handleClose);
    return await this.con.connect(url, options);
  }

  close(): void {
    this.con.onMessage.unsubscribe(this.handleMessage);
    this.con.close();
  }

  isOpen(): boolean {
    return this.con.isOpen();
  }

  getProtocolDiagnostics(): ProtocolConnectionDiagnostics {
    return this.con.getProtocolDiagnostics();
  }

  ping(timeout?: number): Promise<number> {
    return this.con.ping(timeout);
  }

  async cvers(version: string, sku: number): Promise<void> {
    const replies = await this.con.sendCommand(`cvers ${version} ${sku} ${GSERV_THREE_FIELD_CAPABILITY}`, {
      replyCodes: [codes.RPL_CVERS_OK, codes.RPL_CVERS_OUTDATED],
    });
    if (replies[0].code === codes.RPL_CVERS_OUTDATED) {
      const message = replies[0].params ? replies[0].params.splice(1).join(' ').replace(/^:/, '') : 'unknown';
      throw new WolError('Cvers error: ' + message, WolError.Code.OutdatedClient);
    }
  }

  async login(user: string, pass: string, onQueueUpdate?: (update: WolLoginQueueUpdate) => void): Promise<string[]> {
    if (onQueueUpdate) this._onLoginQueueUpdate.subscribe(onQueueUpdate);
    const replies = await this.con
      .sendCommand(['pass ' + Base64.encode(pass), 'nick ' + user, 'user UserName HostName irc.westwood.com :RealName'].join('\r\n'), {
        replyCodes: [codes.RPL_BAD_LOGIN, codes.ERR_YOUREBANNEDCREEP, codes.ERR_SERVER_FULL],
        replyStartCode: codes.RPL_MOTDSTART,
        replyBodyCodes: [codes.RPL_MOTD],
        replyEndCode: codes.RPL_ENDOFMOTD,
        replyHeartbeatCodes: [codes.RPL_LOGIN_QUEUE],
        heartbeatTimeout: Number.POSITIVE_INFINITY,
      })
      .finally(() => {
        if (onQueueUpdate) this._onLoginQueueUpdate.unsubscribe(onQueueUpdate);
      });

    if (replies.length === 1) {
      const message = replies[0].params ? replies[0].params.splice(2).join(' ').replace(/^:/, '') : 'unknown';
      if (replies[0].code === codes.RPL_BAD_LOGIN) throw new WolError('Login error: ' + message, WolError.Code.BadLogin);
      if (replies[0].code === codes.ERR_YOUREBANNEDCREEP) {
        throw new WolError('Login error: ' + message, WolError.Code.BannedFromServer, message);
      }
      if (replies[0].code === codes.ERR_SERVER_FULL) throw new WolError('Login error: ' + message, WolError.Code.ServerFull);
    }

    this.currentUser = user;
    this.serverName = replies[0].raw.match(/^:([^\s]+)/)?.[1] || '';
    return replies.slice(0, -1).map((reply) => reply.raw.replace(/^.*:- /, ''));
  }

  async setLocale(locale: number): Promise<void> {
    await this.con.sendCommand('setlocale ' + locale, {
      replyCodes: [codes.RPL_SET_LOCALE],
    });
  }

  async getLocale(): Promise<string | WolLocale> {
    if (!this.currentUser) throw new IrcConnection.NotAuthenticatedError('Must login first');
    const replies = await this.con.sendCommand('getlocale ' + this.currentUser, {
      replyCodes: [codes.RPL_GET_LOCALE],
    });
    return replies[0].params?.[2].split('`')[1] ?? WolLocale.Unknown;
  }

  async joinChannel(channelName: string, pass?: string): Promise<void> {
    if (!this.currentUser) throw new IrcConnection.NotAuthenticatedError('Must login before sending messages');
    const escapedChannelName = IrcProtocol.escapeChannelName(channelName);
    const replies = await this.con.sendCommand('join ' + escapedChannelName + (pass !== undefined ? ' ' + pass : ''), {
      replyCodes: [
        [codes.ERR_NOSUCHCHANNEL, (reply) => !!reply.params && reply.params[1] === this.currentUser && reply.params[2] === escapedChannelName],
        codes.ERR_BADCHANNELKEY,
        codes.ERR_CHANNELISFULL,
        codes.ERR_BANNEDFROMCHAN,
      ],
      replyMatch: new RegExp(`^:${escapeRegExp(this.currentUser)}![^ ]+ JOIN :[^ ]+ ${escapeRegExp(escapedChannelName)}$`, 'i'),
    });

    if (replies[0].code !== undefined) {
      switch (replies[0].code) {
        case codes.ERR_NOSUCHCHANNEL:
          throw new WolError('No such channel', WolError.Code.NoSuchChannel);
        case codes.ERR_BADCHANNELKEY:
          throw new WolError('Wrong password', WolError.Code.BadChannelPass);
        case codes.ERR_CHANNELISFULL:
          throw new WolError('Channel is full', WolError.Code.ChannelFull);
        case codes.ERR_BANNEDFROMCHAN:
          throw new WolError('Banned from channel', WolError.Code.BannedFromChannel);
        default:
          throw new Error('Unknown error');
      }
    } else {
      this.lastChannelOpts.set(channelName, pass);
    }
  }

  async listUsers(channelName: string): Promise<WolUser[]> {
    const replies = await this.con.sendCommand('NAMES ' + IrcProtocol.escapeChannelName(channelName), {
      replyCodes: [codes.ERR_NOSUCHCHANNEL, codes.ERR_NOTONCHANNEL],
      replyBodyCodes: [codes.RPL_NAMREPLY],
      replyEndCode: codes.RPL_ENDOFNAMES,
    });
    if (replies[0].code !== codes.RPL_NAMREPLY) throw new Error('Unknown error');
    return this.parseNames(replies.slice(0, -1)).sort(
      (left, right) => Number(!!left.inGame) - Number(!!right.inGame) || Number(right.operator) - Number(left.operator),
    );
  }

  async rejoinLastChannels(): Promise<void> {
    for (const [channelName, pass] of this.lastChannelOpts) {
      if (!this.isInChannel(channelName)) await this.joinChannel(channelName, pass);
    }
  }

  sendChatMessage(message: string, recipient: { type: ChatRecipientType; name: string }): void {
    if (!this.currentUser) throw new IrcConnection.NotAuthenticatedError('Must login before sending messages');
    if (recipient.type === ChatRecipientType.Channel || recipient.type === ChatRecipientType.Whisper) this.privmsg([recipient.name], message);
  }

  privmsg(recipients: string[], message: string): void {
    if (!this.currentUser) throw new IrcConnection.NotAuthenticatedError('Must login before sending messages');
    const encodedRecipients = recipients.map((recipient) => (recipient.startsWith('#') ? IrcProtocol.escapeChannelName(recipient) : recipient)).join(',');
    this.con.sendMessage(`privmsg ${encodedRecipients} :` + message);
    for (const recipient of recipients) {
      const isChannel = recipient.startsWith('#');
      this._onChatMessage.dispatch(this, {
        from: this.currentUser,
        to: {
          type: isChannel ? ChatRecipientType.Channel : ChatRecipientType.Whisper,
          name: recipient,
        },
        text: message,
        time: new Date(),
      });
    }
  }

  kick(users: string[], channelName: string, reason?: string): void {
    this.con.sendMessage(`kick ${IrcProtocol.escapeChannelName(channelName)} ${users.join(',')} :` + (reason || ''));
  }

  partyInvite(user: string): void {
    this.con.sendMessage('PARTY_INVITE ' + user);
  }

  partyAccept(user: string): void {
    this.con.sendMessage('PARTY_ACCEPT ' + user);
  }

  partyDecline(user: string): void {
    this.con.sendMessage('PARTY_DECLINE ' + user);
  }

  partyInviteUnavailable(user: string): void {
    this.con.sendMessage('PARTY_INVITE_UNAVAILABLE ' + user);
  }

  partyLeave(): void {
    this.con.sendMessage('PARTY_LEAVE');
  }

  partyPrevent(user: string, prevent: boolean): void {
    this.con.sendMessage(`PARTY_PREVENT ${user} ` + (prevent ? '1' : '0'));
  }

  partyStatus(): void {
    this.con.sendMessage('PARTY_STATUS');
  }

  partyNoInvites(noInvites: boolean): void {
    this.con.sendMessage('PARTY_NOINVITES ' + (noInvites ? '1' : '0'));
  }

  async listGames(channelType: number, expectedChannelType: number): Promise<WolGameListEntry[]> {
    if (!this.currentUser) throw new IrcConnection.NotAuthenticatedError('Must login before sending messages');
    const replies = await this.con.sendCommand(`list ${channelType} ` + channelType, {
      replyStartCode: codes.RPL_LISTSTART,
      replyBodyCodes: [codes.RPL_LIST, codes.RPL_GAME_CHANNEL],
      replyEndCode: codes.RPL_LISTEND,
    });

    return replies
      .slice(1, -1)
      .map((reply): WolGameListEntry | undefined => {
        if (!reply.params || reply.params.length < 9) throw new Error(`Unexpected reply for list command "${reply.raw}". Insufficient params.`);
        const name = IrcProtocol.unescapeChannelName(reply.params[1]);
        const humanPlayers = reply.params[2];
        const listedChannelType = Number(reply.params[4]);
        const tournament = reply.params[5];
        const resLocked = reply.params[6];
        const hostPing = reply.params[7];
        const [passLockCode, topicData] = reply.params[8]?.split('::') ?? [];
        const hostMuted = reply.params[9];

        if (listedChannelType === expectedChannelType && topicData) {
          const topic = new Parser().parseTopic(topicData);
          if (topic) {
            return {
              hostName: name.match(/^#?([^']+)'s game$/)?.[1] ?? '',
              hostPing: Number(hostPing),
              hostMuted: Boolean(Number(hostMuted)),
              name,
              description: topic.description,
              modHash: topic.modHash,
              modName: topic.modName,
              tournament: Boolean(Number(tournament)),
              humanPlayers: Number(humanPlayers),
              aiPlayers: topic.aiPlayers,
              maxPlayers: topic.maxPlayers,
              observers: topic.observers,
              observable: topic.observable,
              mapName: topic.mapName,
              passLocked: Number(passLockCode) === 384,
              resLocked: Boolean(Number(resLocked)),
            };
          }
        }
        return undefined;
      })
      .filter((entry): entry is WolGameListEntry => entry !== undefined);
  }

  leaveChannel(channelName: string): void {
    if (this.currentChannels.has(channelName)) {
      this.lastChannelOpts.delete(channelName);
      this.pendingChannelUsers.delete(channelName);
      this.con.sendMessage('PART ' + IrcProtocol.escapeChannelName(channelName));
    }
  }

  leaveAllChannels(): void {
    for (const channelName of this.getCurrentChannels()) this.leaveChannel(channelName);
  }

  async createGame(channelName: string, minPlayers: number, maxPlayers: number, channelType: number, tournament: boolean, pass?: string, privateGame = false): Promise<void> {
    if (!this.currentUser) throw new IrcConnection.NotAuthenticatedError('Must login before sending messages');
    const escapedChannelName = IrcProtocol.escapeChannelName(channelName);
    const replies = await this.con.sendCommand(
      `joingame ${escapedChannelName} ${minPlayers} ${maxPlayers} ${channelType} ` +
        `${Number(privateGame)} 0 ${Number(tournament)} 0` +
        (pass ? ' ' + pass : ''),
      {
        replyCodes: [codes.ERR_UNKNOWNERROR],
        replyMatch: new RegExp(`^:${escapeRegExp(this.currentUser)}![^ ]+ JOINGAME [^:]+:${escapeRegExp(escapedChannelName)}$`, 'i'),
      },
    );
    if (replies[0].code === codes.ERR_UNKNOWNERROR) {
      throw new WolError('Room session conflict', WolError.Code.RoomSessionConflict);
    }
    this.logger.info(`Created game "${channelName}"`);
    this.currentChannels.add(channelName);
    this.currentGameChannel = channelName;
    this.logger.info(`Joined channel "${channelName}"`);
  }

  makeGameChannelName(): string {
    const escaped = IrcProtocol.escapeChannelName('#' + this.getCurrentUser() + "'s game").slice(0, IrcProtocol.MAX_CHANNELNAME_LEN - 1);
    return IrcProtocol.unescapeChannelName(escaped);
  }

  async joinGame(channelName: string, pass?: string, observe = false): Promise<void> {
    if (!this.currentUser) throw new IrcConnection.NotAuthenticatedError('Must login before sending messages');
    const escapedChannelName = IrcProtocol.escapeChannelName(channelName);
    const replies = await this.con.sendCommand(`joingame ${escapedChannelName} ${Number(observe)} ` + (pass || ''), {
      replyCodes: [
        codes.ERR_UNKNOWNERROR,
        codes.ERR_BADCHANNELKEY,
        codes.ERR_GAMEHASCLOSED,
        codes.ERR_CHANNELISFULL,
        codes.ERR_BANNEDFROMCHAN,
        codes.ERR_RESTRICTED,
      ],
      replyMatch: new RegExp(`^:${escapeRegExp(this.currentUser)}![^ ]+ JOINGAME [^:]+:${escapeRegExp(escapedChannelName)}$`, 'i'),
    });

    if (replies[0].code === undefined) {
      this.currentChannels.add(channelName);
      this.currentGameChannel = channelName;
      this.logger.info(`Joined channel "${channelName}"`);
      return;
    }

    switch (replies[0].code) {
      case codes.ERR_UNKNOWNERROR:
        throw new WolError('Room session conflict', WolError.Code.RoomSessionConflict);
      case codes.ERR_BADCHANNELKEY:
        throw new WolError('Wrong password', WolError.Code.BadChannelPass);
      case codes.ERR_GAMEHASCLOSED:
      case codes.ERR_RESTRICTED:
        throw new WolError('Game has closed', WolError.Code.GameHasClosed);
      case codes.ERR_CHANNELISFULL:
        throw new WolError('Channel is full', WolError.Code.ChannelFull);
      case codes.ERR_BANNEDFROMCHAN:
        throw new WolError('Banned from channel', WolError.Code.BannedFromChannel);
      default:
        throw new Error('Unknown error');
    }
  }

  sendGservPing(gservId: string, pingMillis: number): void {
    if (!this.currentGameChannel) throw new Error('No game channel active');
    this.con.sendMessage(`gping ${IrcProtocol.escapeChannelName(this.currentGameChannel)} ${gservId} ` + Math.floor(pingMillis));
  }

  startGame(playerNames: string[]): void {
    if (!this.currentGameChannel) throw new Error('No game channel active');
    this.con.sendMessage(`startg ${IrcProtocol.escapeChannelName(this.currentGameChannel)} ` + playerNames.join(','));
  }

  parseNames(replies: IrcCommandReply[]): WolUser[] {
    let users: WolUser[] = [];
    replies.forEach((reply) => {
      users = users.concat(this.parseNamReply(reply));
    });
    return users;
  }

  parseNamReply(reply: IrcCommandReply): WolUser[] {
    return reply.raw
      .replace(new RegExp('^.*(=|\\*) [^ ]+ :'), '')
      .split(' ')
      .map((user) => user.split(','))
      .map(([name, inGame, ping, fresh]) => {
        const operator = name.startsWith(WolConnection.CHAN_OP_PREFIX);
        return {
          name: operator ? name.slice(WolConnection.CHAN_OP_PREFIX.length) : name,
          operator,
          inGame: Boolean(Number(inGame)),
          fresh: Boolean(Number(fresh)),
          ping: Number(ping),
        };
      });
  }

  sendPlayerReady(ready: boolean): void {
    if (!this.currentGameChannel) throw new Error('No game channel active');
    this.gameOpt(this.currentGameChannel, 'A' + (ready ? 1 : 0));
  }

  sendPlayerHasMap(status: WolHasMapStatus): void {
    if (!this.currentGameChannel) throw new Error('No game channel active');
    this.gameOpt(this.currentGameChannel, 'K' + status);
  }

  sendGameStartRequest(): void {
    if (!this.currentGameChannel) throw new Error('No game channel active');
    this.gameOpt(this.currentGameChannel, 'G');
  }

  sendGameSlotsInfo(data: string): void {
    if (!this.currentGameChannel) throw new Error('No game channel active');
    this.gameOpt(this.currentGameChannel, 'L' + data);
  }

  sendPingData(data: string): void {
    if (!this.currentGameChannel) throw new Error('No game channel active');
    this.gameOpt(this.currentGameChannel, 'P' + data);
  }

  sendObserverSlot(slotIndex: number): void {
    if (!this.currentGameChannel) throw new Error('No game channel active');
    this.gameOpt(this.currentGameChannel, 'O' + slotIndex);
  }

  sendGameOpts(data: string): void {
    if (!this.currentGameChannel) throw new Error('No game channel active');
    this.gameOpt(this.currentGameChannel, data);
  }

  sendPlayerOpts(target: string, countryId: number, colorId: number, startPos: number, teamId: number): void {
    if (!this.currentGameChannel) throw new Error('No game channel active');
    this.gameOpt(target, `R${countryId},${colorId},${startPos},${teamId},0,0,0`);
  }

  sendModeChannelMax(channelName: string, maxUsers: number): void {
    this.con.sendMessage(`MODE ${IrcProtocol.escapeChannelName(channelName)} +l ` + maxUsers);
  }

  sendGameTopic(
    humanPlayers: number,
    maxPlayers: number,
    aiPlayers: number,
    observers: number,
    observable: boolean,
    mapName: string,
    modHash: number,
    description: string,
    modName?: string,
  ): void {
    if (!this.currentGameChannel) throw new Error('No game channel active');
    const encodedMapName = new FileNameEncoder().encode(mapName);
    const encodedDescription = Base64.encode(utf16ToBinaryString(description.slice(0, WolConnection.MAX_ROOM_DESC_LEN - 1)));
    const encodedModName = modName !== undefined ? Base64.encode(utf16ToBinaryString(modName.slice(0, WolConnection.MAX_ROOM_DESC_LEN - 1))) : '';
    const escapedChannelName = IrcProtocol.escapeChannelName(this.currentGameChannel);
    this.con.sendMessage(
      `topic ${escapedChannelName} :g${humanPlayers}${maxPlayers}N39,` +
        modHash +
        `,${aiPlayers},${observers},${observable ? 1 : 0},` +
        encodedMapName +
        `,${encodedDescription},` +
        encodedModName,
    );
  }

  gameOpt(target: string, opt: string): void {
    if (!this.currentUser) throw new IrcConnection.NotAuthenticatedError('Must login first');
    if (!this.currentGameChannel) throw new Error('No game channel active');
    const encodedTarget = target.startsWith('#') ? IrcProtocol.escapeChannelName(target) : target;
    this.con.sendMessage(`gameopt ${encodedTarget} :` + opt);
    this._onGameOpt.dispatch(this, {
      user: this.currentUser,
      target,
      opt,
    });
  }

  handleJoin(raw: string): void {
    const match = raw.match(/^:([^ !]+)![^ ]+ JOIN :([^ ]+) ([^ ]+)/i);
    if (!match) throw new WolMessageFormatError('JOIN', raw);
    const [, user, userData, channelData] = match;
    const values = userData.trim().split(',');
    const channel = IrcProtocol.unescapeChannelName(channelData);
    if (this.currentUser === user) {
      this.currentChannels.add(channel);
      this.logger.info(`Joined channel "${channel}"`);
    }
    this._onJoinChannel.dispatch(this, {
      type: 'join',
      user: {
        name: user,
        ping: Number(values[1]),
        operator: Boolean(Number(values[2])),
        fresh: Boolean(Number(values[3])),
      },
      channel,
    });
  }

  handleJoingame(raw: string): void {
    const match = raw.match(/^:([^ !]+)![^ ]+ JOINGAME ([^:]+):([^ ]+)/i);
    if (!match) throw new WolMessageFormatError('JOINGAME', raw);
    const [, user, userData, channelData] = match;
    const values = userData.trim().split(' ');
    const channel = IrcProtocol.unescapeChannelName(channelData);
    if (user !== this.currentUser) this.logger.info(`Player "${user}" joined game "${channel}"`);
    this._onJoinChannel.dispatch(this, {
      type: 'join',
      user: {
        name: user,
        operator: false,
        ping: Number(values[5]),
        fresh: Boolean(Number(values[6])),
      },
      channel,
    });
  }

  handleStartGame(raw: string): void {
    const match = raw.match(/^:[^ ]+ STARTG [^:]+:([^ ]+) :([^ ]+) (\d+)/i);
    if (!match) throw new WolMessageFormatError('STARTG', raw);
    const [, gservUrl, gameId, timestamp] = match;
    this._onGameStart.dispatch(this, {
      gameId,
      timestamp: Number(timestamp),
      gservUrl,
    });
  }

  handleGserv(raw: string): void {
    // New: ":code GSERV nick :nodeID displayName url"
    // Legacy: ":code GSERV nick :name url"
    const threeField = raw.match(/^[^ ]+ GSERV [^:]+:([^ ]+) ([^ ]+) ([^ ]+)/i);
    if (threeField) {
      const [, id, displayName, url] = threeField;
      this._onGameServer.dispatch(this, {
        id,
        displayName,
        url,
      });
      return;
    }
    const twoField = raw.match(/^[^ ]+ GSERV [^:]+:([^ ]+) ([^ ]+)/i);
    if (!twoField) throw new WolMessageFormatError('GSERV', raw);
    const [, id, url] = twoField;
    this._onGameServer.dispatch(this, {
      id,
      displayName: id,
      url,
    });
  }

  handlePrivMsg(raw: string): void {
    const match = raw.match(/^:([^ !]+)![^ ]+ PRIVMSG ([^ ]+) :(.*)/i);
    if (!match) throw new WolMessageFormatError('PRIVMSG', raw);
    const [, from, recipient, text] = match;
    let message: ChatMessage | undefined;
    const time = new Date();

    if (recipient.startsWith('#')) {
      message = {
        from,
        to: {
          type: ChatRecipientType.Channel,
          name: IrcProtocol.unescapeChannelName(recipient),
        },
        text,
        time,
      };
    } else if (recipient === this.currentUser) {
      message = {
        from,
        to: {
          type: ChatRecipientType.Whisper,
          name: recipient,
        },
        text,
        time,
      };
    }
    if (message) this._onChatMessage.dispatch(this, message);
  }

  handleLoginQueueUpdate(reply: IrcCommandReply): void {
    if (!reply.params) throw new Error('Unexpected queue update reply ' + reply.raw);
    const [, position, avgWaitSeconds] = reply.params;
    this._onLoginQueueUpdate.dispatch(this, {
      position: Number(position.slice(1)),
      avgWaitSeconds: avgWaitSeconds ? Number(avgWaitSeconds) : 0,
    });
  }

  handlePartyUpdate(raw: string): void {
    const parts = raw.split(' ');
    const payload = parts.slice(3).join(' ');
    const partyUpdate = payload.startsWith(':') ? payload.slice(1) : payload;
    if (partyUpdate) this._onPartyUpdate.dispatch(this, partyUpdate);
  }

  handleNamReply(reply: IrcCommandReply): void {
    if (!reply.params) throw new Error(`Missing NAMREPLY params: "${reply.raw}"`);
    const channel = IrcProtocol.unescapeChannelName(reply.params[2]);
    const users = this.parseNamReply(reply);
    const pendingUsers = this.pendingChannelUsers.get(channel);
    if (pendingUsers) pendingUsers.push(...users);
    else this.pendingChannelUsers.set(channel, users);
  }

  handleEndOfNames(reply: IrcCommandReply): void {
    if (!reply.params) throw new Error(`Missing ENDOFNAMES params: "${reply.raw}"`);
    const channel = IrcProtocol.unescapeChannelName(reply.params[1]);
    const users = dedupeLobbyUsers(this.pendingChannelUsers.get(channel) ?? []);
    this.pendingChannelUsers.delete(channel);
    this._onChannelUsers.dispatch(this, {
      channelName: channel,
      users,
    });
  }

  handleGameReport(reply: IrcCommandReply): void {
    if (!reply.params) throw new Error(`Missing GAME_REPORT params: "${reply.raw}"`);
    if (reply.params.length < 2) throw new Error('Insufficient number of params for GAME_REPORT: ' + reply.params.length);
    const report = new WolGameReport(reply.params[1].slice(1));
    this._onGameReport.dispatch(this, report);
  }

  handleIrcError(raw: string): void {
    const match = raw.match(/^:([^ !]+) (\d+) ([^ ]+) (?:([^ ]*) )?:(.*)/i);
    if (!match) return;
    const [, from, code, recipient, , text] = match;
    if ([codes.ERR_NOSUCHNICK, codes.ERR_NOSUCHCHANNEL, codes.ERR_NOTONCHANNEL, codes.ERR_CHANOPRIVSNEEDED].includes(Number(code))) {
      let message: ChatMessage | undefined;
      if (recipient === this.currentUser) {
        message = {
          from,
          to: {
            type: ChatRecipientType.Page,
            name: recipient,
          },
          text,
          time: new Date(),
        };
      }
      if (message) this._onChatMessage.dispatch(this, message);
    }
  }

  handlePageOrNotice(raw: string): void {
    const match = raw.match(/^:([^ !]+)(?:![^ ]+)? (?:PAGE|NOTICE) ([^ ]+) :(.*)/i);
    if (!match) throw new WolMessageFormatError('PAGE', raw);
    const [, from, recipient, text] = match;
    this._onChatMessage.dispatch(this, {
      text,
      from,
      to: {
        type: ChatRecipientType.Page,
        name: recipient,
      },
      time: new Date(),
    });
  }

  handlePart(raw: string): void {
    const match = raw.match(/^:([^ !]+)![^ ]+ PART ([^ ]+)/i);
    if (!match) throw new WolMessageFormatError('PART', raw);
    const [, user, channelData] = match;
    const channel = IrcProtocol.unescapeChannelName(channelData);

    if (user === this.currentUser) {
      if (channel === this.currentGameChannel) this.currentGameChannel = undefined;
      this.currentChannels.delete(channel);
      this.lastChannelOpts.delete(channel);
      this.pendingChannelUsers.delete(channel);
      this.logger.info(`Left channel "${channel}"`);
    } else if (channel === this.currentGameChannel) {
      this.logger.info(`Player "${user}" left game "${channel}"`);
    }

    this._onLeaveChannel.dispatch(this, {
      type: 'leave',
      user: {
        name: user,
      },
      channel,
    });
  }

  handleKick(raw: string): void {
    const match = raw.match(/^:([^ !]+)![^ ]+ KICK ([^ ]+) ([^ ]+)/i);
    if (!match) throw new WolMessageFormatError('KICK', raw);
    const [, , channelData, user] = match;
    const channel = IrcProtocol.unescapeChannelName(channelData);

    if (user === this.currentUser) {
      if (channel === this.currentGameChannel) this.currentGameChannel = undefined;
      this.currentChannels.delete(channel);
      this.lastChannelOpts.delete(channel);
      this.pendingChannelUsers.delete(channel);
      this.logger.info(`Left channel "${channel}"`);
    }

    this._onLeaveChannel.dispatch(this, {
      type: 'leave',
      user: {
        name: user,
      },
      channel,
    });
  }

  handleGameOpt(raw: string): void {
    const match = raw.match(/^:([^ !]+)![^ ]+ GAMEOPT ([^ ]+) :(.*)/i);
    if (!match) throw new WolMessageFormatError('GAMEOPT', raw);
    const [, user, targetData, opt] = match;
    const target = targetData.startsWith('#') ? IrcProtocol.unescapeChannelName(targetData) : targetData;
    this._onGameOpt.dispatch(this, {
      user,
      target,
      opt,
    });
  }

  handleMode(raw: string): void {
    const match = raw.match(/^:([^ !]+)![^ ]+ MODE ([^ ]+) \+l (\d+)/i);
    if (match) this._onGameMode.dispatch(this, Number(match[3]));
    else this.logger.warn('Got unknown MODE line: ' + raw);
  }
}
