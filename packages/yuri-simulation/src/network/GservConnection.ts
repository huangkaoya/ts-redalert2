import * as Base64Module from '../util/Base64';
import * as DataStreamModule from '../data/DataStream';
import * as EventModule from '../util/event';
import type { EventLike } from '../util/event';
import { ChatRecipientType, type ChatMessage } from './chat/ChatMessage';
import { GservError } from './GservError';
import { IrcConnection, type IrcConnectOptions, type IrcCommandReply, type IrcConnectTarget, type TransportKind } from './IrcConnection';
import type { ProtocolConnectionDiagnostics } from './ProtocolDiagnostics';
import { Parser } from './gameopt/Parser';
import { Serializer } from './gameopt/Serializer';
import * as codes from './gservCodes';
import { API_VERSION, RECIPIENT_ALL, RECIPIENT_TEAM, STALL_RECONNECT_CLOSE_CODE } from './gservConfig';

const EventDispatcher: typeof EventModule.EventDispatcher = EventModule.EventDispatcher;
const DataStream: {
  new (size?: number): {
    dynamicSize: boolean;
    writeUint8(value: number): void;
    writeUint32(value: number): void;
    writeUint8Array(value: Uint8Array): void;
    toUint8Array(): Uint8Array;
  };
} = DataStreamModule.DataStream;
const Base64: {
  encode(value: string): string;
} = Base64Module.Base64;

type LoggerLike = ConstructorParameters<typeof IrcConnection>[1];

export interface NetRateChange {
  rate: number;
  turnNo: number;
}

export interface GservTaunt {
  from: string;
  tauntNo: number;
}

export interface GservTransportOpenInfo {
  service: 'gserv';
  kind: TransportKind;
  url: string;
}

export interface GservGameDesync {
  /** Exact server line, retained so headless diagnostics do not discard protocol details. */
  rawMessage: string;
  /** IRC trailing parameter, when the server includes a turn/hash explanation. */
  detail?: string;
}

const errorCodeMap = new Map<number, GservError.Code>([
  [codes.RPL_BAD_LOGIN, GservError.Code.BadLogin],
  [codes.RPL_TOO_MANY_LOGIN_ATTEMPTS, GservError.Code.TooManyLoginAttempts],
  [codes.RPL_ALREADY_LOGGED_IN, GservError.Code.AlreadyLoggedIn],
  [codes.RPL_INSTANCE_EXISTS, GservError.Code.InstanceAlreadyExists],
  [codes.RPL_INSTANCE_TOO_MANY, GservError.Code.CreatedTooManyInstances],
  [codes.RPL_INSTANCE_NONEXISTENT, GservError.Code.InstanceNonExistent],
  [codes.RPL_INSTANCE_NOT_ALLOWED, GservError.Code.InstanceNotAllowed],
  [codes.RPL_INSTANCE_ALREADY_STARTED, GservError.Code.InstanceAlreadyStarted],
  [codes.RPL_INSTANCE_VERS_MISMATCH, GservError.Code.InstanceVersMismatch],
]);

export class GservConnection {
  private _onLoadInfo = new EventDispatcher<string>();
  private _onGameStart = new EventDispatcher<void>();
  private _onGameActions = new EventDispatcher<Uint8Array>();
  private _onGameDesync = new EventDispatcher<GservGameDesync>();
  private _onRateChange = new EventDispatcher<NetRateChange>();
  private _onChatMessage = new EventDispatcher<ChatMessage>();
  private _onTaunt = new EventDispatcher<GservTaunt>();
  private _onPlayerDisconnect = new EventDispatcher<string>();
  private _onPrivMsgNotAllowed = new EventDispatcher<void>();
  private currentUser?: string;
  private serverName?: string;

  get onError() {
    return this.con.onError;
  }

  get onClose() {
    return this.con.onClose;
  }

  get onLoadInfo(): EventLike<string> {
    return this._onLoadInfo.asEvent();
  }

  get onGameStart(): EventLike<void> {
    return this._onGameStart.asEvent();
  }

  get onGameActions(): EventLike<Uint8Array> {
    return this._onGameActions.asEvent();
  }

  get onGameDesync(): EventLike<GservGameDesync> {
    return this._onGameDesync.asEvent();
  }

  get onRateChange(): EventLike<NetRateChange> {
    return this._onRateChange.asEvent();
  }

  get onChatMessage(): EventLike<ChatMessage> {
    return this._onChatMessage.asEvent();
  }

  get onTaunt(): EventLike<GservTaunt> {
    return this._onTaunt.asEvent();
  }

  get onPlayerDisconnect(): EventLike<string> {
    return this._onPlayerDisconnect.asEvent();
  }

  get onPrivMsgNotAllowed(): EventLike<void> {
    return this._onPrivMsgNotAllowed.asEvent();
  }

  static factory(logger: LoggerLike, onTransportOpen?: (info: GservTransportOpenInfo) => void): GservConnection {
    return new this(
      new IrcConnection(
        {
          service: 'gserv',
          mode: 'text',
          binaryRplPrefix: codes.RPL_BIN_PREFIX,
          binaryReqPrefix: codes.REQ_BIN_PREFIX,
          logFilter: (message) =>
            message
              .replace(/^(user [^ ]+) ([^ ]+)/i, '$1 <redacted>')
              .replace(/^((:.+!.+@.+)?privmsg ([^ ]+ )+):(.+)\r?\n?$/i, '$1:<redacted>'),
          onTransportOpen: onTransportOpen
            ? ({ kind, url }) =>
                onTransportOpen({
                  service: 'gserv',
                  kind,
                  url,
                })
            : void 0,
        },
        logger,
      ),
    );
  }

  private handleMessage = (message: string | Uint8Array): void => {
    if (typeof message === 'string') {
      const parts = message.split(' ');
      const command = parts[1]?.toLowerCase();
      let rate: string;
      let turnNo: string;

      if (parts[0] === 'ping') this.isOpen() && this.con.sendMessage('pong' + (parts[1] ? ' ' + parts[1] : ''));
      else if (command === 'privmsg') this.handlePrivMsg(message);
      else if (parts[1] === '' + codes.RPL_LOAD_INFO) this.handleLoadInfo(parts[3]);
      else if (parts[1] === '' + codes.RPL_GAME_START) this.handleGameStart();
      else if (parts[1] === '' + codes.RPL_GAME_DESYNC) {
        const detail = parts.slice(3).join(' ').replace(/^:/, '').trim();
        this._onGameDesync.dispatch(this, {
          rawMessage: message.trim(),
          ...(detail ? { detail } : {}),
        });
      }
      else if (parts[1] === '' + codes.RPL_NET_RATE) {
        [rate, turnNo] = parts[3].slice(1).split(',');
        this._onRateChange.dispatch(this, {
          rate: Number(rate),
          turnNo: Number(turnNo),
        });
      } else if (parts[1] === '' + codes.RPL_TAUNT) {
        this._onTaunt.dispatch(this, {
          from: parts[0].replace(/^:/, ''),
          tauntNo: Number(parts[3].replace(/^:/, '')),
        });
      } else if (parts[1] === '' + codes.RPL_PLAYER_DISCONNECT) this._onPlayerDisconnect.dispatch(this, parts[3].replace(/^:/, ''));
      else if (parts[1] === '' + codes.RPL_PRIVMSG_NOT_ALLOWED) this._onPrivMsgNotAllowed.dispatch(this);
    } else if (message[0] === codes.RPL_BIN_GAME_ACTIONS) {
      this.handlePlayerActions(message.slice(1));
    }
  };

  constructor(private con: IrcConnection) {}

  getCurrentUser(): string | undefined {
    return this.currentUser;
  }

  getServerName(): string | undefined {
    return this.serverName;
  }

  async connect(url: IrcConnectTarget, options?: IrcConnectOptions): Promise<void> {
    this.con.onMessage.unsubscribe(this.handleMessage);
    this.con.onMessage.subscribe(this.handleMessage);
    try {
      return await this.con.connect(url, options);
    } catch (error) {
      this.con.onMessage.unsubscribe(this.handleMessage);
      throw error;
    }
  }

  close(): void {
    this.con.onMessage.unsubscribe(this.handleMessage);
    this.con.close();
    this.currentUser = undefined;
  }

  closeForStallReconnect(): void {
    this.con.close({ closeCode: STALL_RECONNECT_CLOSE_CODE, reason: 'stall-reconnect' });
  }

  async resumeStall(lastReceivedTurn: number, hasReceivedTurn: boolean): Promise<void> {
    const turn = hasReceivedTurn ? String(lastReceivedTurn) : 'none';
    const replies = await this.con.sendCommand('resume ' + turn, {
      replyCodes: [codes.RPL_INSTANCE_CONNECTED, codes.RPL_INVALID_PARAMS],
    });
    if (replies[0].code !== codes.RPL_INSTANCE_CONNECTED) {
      const message = replies[0].params ? replies[0].params.splice(1).join(' ').replace(/^:/, '') : 'stall resume rejected';
      throw new GservError('Resume error: ' + message, GservError.Code.InstanceAlreadyStarted);
    }
  }

  isOpen(): boolean {
    return this.con.isOpen();
  }

  getProtocolDiagnostics(): ProtocolConnectionDiagnostics {
    return this.con.getProtocolDiagnostics();
  }

  async cvers(version: string): Promise<void> {
    const replies = await this.con.sendCommand(`cvers ${version} ` + API_VERSION, {
      replyCodes: [codes.RPL_CVERS_OK, codes.RPL_CVERS_OUTDATED],
    });
    if (replies[0].code === codes.RPL_CVERS_OUTDATED) {
      const message = replies[0].params ? replies[0].params.splice(1).join(' ').replace(/^:/, '') : 'unknown';
      throw new GservError('Cvers error: ' + message, GservError.Code.OutdatedClient);
    }
  }

  async login(user: string, pass: string): Promise<void> {
    const replies = await this.con.sendCommand(`user ${user} ` + Base64.encode(pass), {
      replyCodes: [codes.RPL_LOGGED_IN, codes.RPL_BAD_LOGIN, codes.RPL_TOO_MANY_LOGIN_ATTEMPTS, codes.RPL_ALREADY_LOGGED_IN],
      timeout: 10,
    });
    if (replies[0].code !== codes.RPL_LOGGED_IN) {
      const code = errorCodeMap.get(replies[0].code ?? -1) ?? GservError.Code.Unknown;
      const message = replies[0].params ? replies[0].params.splice(1).join(' ').replace(/^:/, '') : 'unknown';
      throw new GservError('Login error: ' + message, code);
    }
    this.currentUser = user;
    this.serverName = replies[0].raw.match(/^:([^\s]+)/)?.[1] || '';
  }

  async createGame(gameId: string, timestamp: number, gameOpts: string, version: string, modHash: number, privateGame = false): Promise<void> {
    if (gameOpts.includes(' ')) throw new Error('Game opts string cannot include spaces');
    const replies = await this.con.sendCommand(`create ${gameId} ${timestamp} ${gameOpts} ${version} ${modHash} ` + Number(privateGame), {
      replyCodes: [
        codes.RPL_INSTANCE_CREATED,
        codes.RPL_INSTANCE_EXISTS,
        codes.RPL_INSTANCE_TOO_MANY,
        codes.RPL_INSTANCE_NONEXISTENT,
        codes.RPL_INSTANCE_NOT_ALLOWED,
        codes.RPL_INSTANCE_ALREADY_STARTED,
      ],
    });
    if (replies[0].code !== codes.RPL_INSTANCE_CREATED) {
      const code = errorCodeMap.get(replies[0].code ?? -1) ?? GservError.Code.Unknown;
      const message = replies[0].params ? replies[0].params.splice(1).join(' ').replace(/^:/, '') : 'unknown';
      throw new GservError('Create error: ' + message, code);
    }
  }

  async joinGame(gameId: string, version: string, modHash: number): Promise<void> {
    const replies = await this.con.sendCommand(`join ${gameId} ${version} ` + modHash, {
      replyCodes: [
        codes.RPL_INSTANCE_CONNECTED,
        codes.RPL_INSTANCE_NONEXISTENT,
        codes.RPL_INSTANCE_NOT_ALLOWED,
        codes.RPL_INSTANCE_ALREADY_STARTED,
        codes.RPL_INSTANCE_VERS_MISMATCH,
      ],
    });
    if (replies[0].code !== codes.RPL_INSTANCE_CONNECTED) {
      const code = errorCodeMap.get(replies[0].code ?? -1) ?? GservError.Code.Unknown;
      const message = replies[0].params ? replies[0].params.splice(1).join(' ').replace(/^:/, '') : 'unknown';
      throw new GservError('Join error: ' + message, code);
    }
  }

  async gameOpts(): Promise<string> {
    const replies = await this.con.sendCommand('gameopts', {
      replyCodes: [codes.RPL_GAME_OPTS],
    });
    if (!replies[0].params) throw new Error('Unexpected server reply for getopts command. Missing params.');
    return replies[0].params.splice(1).join(' ').replace(/^:/, '');
  }

  sendLoadedPercent(percent: number): void {
    this.con.sendMessage('loaded ' + percent);
  }

  requestLoadInfo(): void {
    this.con.sendMessage('loadinfo');
  }

  sendGameStateHash(turnNo: number, hash: number): void {
    const stream = new DataStream(10);
    stream.dynamicSize = false;
    stream.writeUint8(codes.REQ_BIN_PREFIX);
    stream.writeUint8(codes.REQ_BIN_GAME_STATE_HASH);
    stream.writeUint32(turnNo);
    stream.writeUint32(hash);
    this.con.sendMessage(stream.toUint8Array());
  }

  sendPlayerActive(active: boolean): void {
    this.con.sendMessage('active ' + (active ? 1 : 0));
  }

  sendTaunt(tauntNo: number): void {
    this.con.sendMessage('taunt ' + tauntNo);
  }

  async ping(timeout?: number): Promise<number> {
    return await this.con.ping(timeout);
  }

  sendPlayerActions(turnNo: number, payload: Uint8Array): void {
    const stream = new DataStream(6);
    stream.writeUint8(codes.REQ_BIN_PREFIX);
    stream.writeUint8(codes.REQ_BIN_GAME_ACTIONS);
    stream.writeUint32(turnNo);
    stream.writeUint8Array(payload);
    this.con.sendMessage(stream.toUint8Array());
  }

  sendMap(mapData: string): void {
    const stream = new DataStream(2);
    stream.writeUint8(codes.REQ_BIN_PREFIX);
    stream.writeUint8(codes.REQ_BIN_PUT_MAP);
    stream.writeUint8Array(new Serializer().serializeMapData(mapData));
    this.con.sendMessage(stream.toUint8Array());
  }

  async getMap(): Promise<string> {
    const stream = new DataStream(2);
    stream.dynamicSize = false;
    stream.writeUint8(codes.REQ_BIN_PREFIX);
    stream.writeUint8(codes.REQ_BIN_GET_MAP);
    const reply = await this.con.sendBinCommand(stream.toUint8Array(), {
      replyCodes: [codes.RPL_BIN_MAP_DATA],
      timeout: 15,
    });
    return new Parser().parseMapData(reply.data);
  }

  handleLoadInfo(data: string): void {
    this._onLoadInfo.dispatch(this, data.replace(/^:/, ''));
  }

  handleGameStart(): void {
    this._onGameStart.dispatch(this, undefined);
  }

  handlePlayerActions(data: Uint8Array): void {
    this._onGameActions.dispatch(this, data);
  }

  sayChannel(message: string): void {
    this.privmsg([RECIPIENT_ALL], message);
  }

  privmsg(recipients: string[], message: string): void {
    if (!this.currentUser) throw new IrcConnection.NotAuthenticatedError('Must login before sending messages');
    if (message.length) this.con.sendMessage(`privmsg ${recipients.join(',')} :` + message);
  }

  handlePrivMsg(raw: string): void {
    const match = raw.match(/^:([A-Za-z0-9-_]+) PRIVMSG ([A-Za-z0-9-_#']+) :(.*)/i);
    if (!match) throw new Error(`Unexpected PRIVMSG message format "${raw}"`);

    const [, from, recipient, text] = match;
    let message: ChatMessage | undefined;
    const time = new Date();
    if (recipient === RECIPIENT_ALL) {
      message = {
        from,
        to: {
          type: ChatRecipientType.Channel,
          name: recipient,
        },
        text,
        time,
      };
    } else if (recipient === this.currentUser) {
      message = {
        from,
        to:
          from === this.getServerName()
            ? {
                type: ChatRecipientType.Page,
                name: recipient,
              }
            : {
                type: ChatRecipientType.Channel,
                name: RECIPIENT_TEAM,
              },
        text,
        time,
      };
    }
    if (message) this._onChatMessage.dispatch(this, message);
  }
}
