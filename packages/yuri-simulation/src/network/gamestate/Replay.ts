import * as Base64Module from '../../util/Base64';
import * as streamUtil from '../../util/stream';
import * as stringUtil from '../../util/string';
import { LOCAL_SKIRMISH_GAME_ID } from '../../game/gameopts/constants';
import type { GameOptions } from '../gameopt/Parser';
import { Parser } from '../gameopt/Parser';
import { Serializer } from '../gameopt/Serializer';
import { ReplayEvent } from './replay/ReplayEvent';
import { ReplayEventFactory } from './replay/ReplayEventFactory';
import type { ReplayEventType } from './replay/ReplayEventType';

const Base64: {
  encode(value: string): string;
  decode(value: string): string;
} = Base64Module.Base64;
const makeTextFileLineIterator: (file: Blob) => AsyncGenerator<string> = streamUtil.makeTextFileLineIterator;
const binaryStringToUtf16: (value: string) => string = stringUtil.binaryStringToUtf16;
const utf16ToBinaryString: (value: string) => string = stringUtil.utf16ToBinaryString;

export interface ReplayHeader {
  replayVersion: number;
  engineVersion: string;
  modHash: number;
  gameId: string;
  gameTimestamp: number;
  gameOptsSerialized: string;
}

export interface ReplayMeta {
  name: string;
  timestamp: number;
}

export class Replay {
  static extension = '.rpl';
  static maxNameLength = 128;
  static engineLineRegex = /^ENGINE \d+\.\d+(?:\.\d+)?( \d+)?$/;
  static currentVersion = 6;
  static skirmishTestVersion = 7;
  static supportedVersions = [5, Replay.currentVersion, Replay.skirmishTestVersion];

  name = '';
  timestamp?: number;
  gameId?: string;
  gameTimestamp?: number;
  gameOpts?: GameOptions;
  engineVersion?: string;
  modHash?: number;
  endTick?: number;
  debugInfo?: string;

  private events: ReplayEvent[] = [];

  static sanitizeFileName(value: string, replacement = '_'): string {
    return value
      .replace(/[/?<>\\:*|"]/g, replacement)
      .replace(/[\x00-\x1f\x7f\x80-\x9f]/g, replacement)
      .slice(0, this.maxNameLength);
  }

  init(gameId: string, gameTimestamp: number, gameOpts: GameOptions, engineVersion: string, modHash: number): void {
    this.gameId = gameId;
    this.gameTimestamp = gameTimestamp;
    this.gameOpts = gameOpts;
    this.engineVersion = engineVersion;
    this.modHash = modHash;
    this.name = Replay.sanitizeFileName(this.gameOpts.mapTitle + ' ' + new Date().toISOString().replace(/(\.|,)\d+Z$/, 'Z'));
    this.timestamp = Date.now();
  }

  writeEvent(...events: ReplayEvent[]): void {
    this.events.push(...events);
  }

  finish(endTick: number): void {
    this.endTick = endTick;
  }

  getEvents(): ReplayEvent[] {
    return this.events;
  }

  *flush(): Generator<string> {
    if (!this.gameOpts) throw new Error('Game options must be set first');
    if (!this.engineVersion) throw new Error('Engine version is not set');
    if (this.modHash === undefined) throw new Error('Mod hash is not set');

    const serializer = new Serializer();
    let chunk = this.getHeaderTag() + '\n';
    chunk += `ENGINE ${this.engineVersion} ${this.modHash}
`;
    const options = serializer.serializeOptions(this.gameOpts, false, this.gameId === LOCAL_SKIRMISH_GAME_ID);
    chunk += [this.gameId, this.gameTimestamp, options].join(' ') + '\n';
    yield chunk;

    chunk = '';
    while (this.endTick === undefined || this.events.length) {
      for (const event of this.events) chunk += event.tickNo + '=' + event.type + '|' + event.serialize() + '\n';
      this.events.length = 0;
      yield chunk;
      chunk = '';
    }

    chunk += this.getEndTag() + ' ' + this.endTick + '\n';
    if (this.debugInfo) chunk += Base64.encode(utf16ToBinaryString(this.debugInfo)) + '\n';
    yield chunk;
  }

  serialize(): string {
    if (this.endTick === undefined) throw new Error('Replay is not finished');

    let data = '';
    const events = this.events.slice();
    for (const chunk of this.flush()) data += chunk;
    this.events = events;
    return data;
  }

  async parseHeader(data: string | Blob): Promise<ReplayHeader> {
    let lineNo = 0;
    let replayVersion: number | undefined;
    let engineVersion: string | undefined;
    let modHash: number | undefined;
    let gameId: string | undefined;
    let gameTimestamp: number | undefined;
    let gameOptsSerialized: string | undefined;

    for await (const line of typeof data === 'string' ? data.split('\n') : makeTextFileLineIterator(data)) {
      if (lineNo === 0) replayVersion = this.readReplayVersion(line);
      else if (lineNo === 1) {
        if (!line.match(Replay.engineLineRegex)) throw new Error('Missing or invalid game engine version line');
        const parts = line.split(' ');
        engineVersion = parts[1];
        modHash = Number((replayVersion ?? 0) < 4 ? '0' : parts[2]);
      } else {
        if (lineNo !== 2) break;
        if (!line.match(/^([a-zA-Z0-9-]+) \d+ .*$/)) throw new Error('Missing or invalid game id/time/opts line');
        const [id, timestamp, opts] = line.split(' ');
        gameId = id;
        gameTimestamp = Number(timestamp);
        gameOptsSerialized = (replayVersion ?? 0) < 6 ? Base64.decode(opts) : opts;
      }
      lineNo++;
    }

    if (lineNo < 3 || replayVersion === undefined || !engineVersion || modHash === undefined || !gameId || gameTimestamp === undefined || gameOptsSerialized === undefined) {
      throw new Error('Bad replay header');
    }

    return {
      replayVersion,
      engineVersion,
      modHash,
      gameId,
      gameTimestamp,
      gameOptsSerialized,
    };
  }

  unserialize(data: string, meta: ReplayMeta): void {
    const lines = data.split('\n');
    let replayVersion = this.readReplayVersion(lines.shift() || '');
    if (!Replay.supportedVersions.includes(replayVersion)) throw new Error('Unsupported replay version ' + replayVersion);

    const parser = new Parser();
    const engineLine = lines.shift();
    if (!engineLine || !engineLine.match(Replay.engineLineRegex)) throw new Error('Missing or invalid game engine version line');
    const [, engineVersion, modHash] = engineLine.split(' ');

    const optsLine = lines.shift();
    if (!optsLine) throw new Error('Missing game id/time/opts line');
    const optsMatch = optsLine.match(/^([a-zA-Z0-9-]+) (\d+) (.*)$/);
    if (!optsMatch) throw new Error('Invalid game id/time/opts line');
    let [, gameId, gameTimestamp, gameOptsSerialized] = optsMatch;
    if (replayVersion < 6) gameOptsSerialized = Base64.decode(gameOptsSerialized);

    const gameOpts = parser.parseOptions(gameOptsSerialized, gameId === LOCAL_SKIRMISH_GAME_ID);
    if ((replayVersion === Replay.skirmishTestVersion) !== Boolean(gameOpts.testMode))
      throw new Error('Skirmish test replay header and options do not match');
    this.init(gameId, Number(gameTimestamp), gameOpts, engineVersion, Number(modHash));
    this.name = meta.name;
    this.timestamp = meta.timestamp;

    let line: string | undefined;
    let reachedEnd = false;
    while ((line = lines.shift())) {
      if (line.startsWith(this.getEndTag())) {
        reachedEnd = true;
        break;
      }

      const eventMatch = line.match(/^(\d+)=(\d+)\|(.+)$/);
      if (!eventMatch) throw new Error(`Invalid event line "${line}"`);
      const [, tickNo, type, eventData] = eventMatch;
      const event = new ReplayEventFactory(parser, new Serializer()).create(Number(type) as ReplayEventType, Number(tickNo));
      event.unserialize(eventData);
      this.writeEvent(event);
    }

    if (!reachedEnd) throw new Error('Incomplete replay data');

    const endLine = line;
    if (!endLine) throw new Error('Invalid end tag');
    const endMatch = endLine.match(new RegExp(`^${this.getEndTag()} (\\d+)$`));
    if (!endMatch) throw new Error('Invalid end tag');
    this.endTick = Number(endMatch[1]);
    if (lines.length >= 1) this.debugInfo = binaryStringToUtf16(Base64.decode(lines[0]));
  }

  getHeaderTag(): string {
    const isTestMode = this.gameId === LOCAL_SKIRMISH_GAME_ID && Boolean(this.gameOpts?.testMode);
    return 'RA2TSREPL_v' + (isTestMode ? Replay.skirmishTestVersion : Replay.currentVersion);
  }

  readReplayVersion(value: string): number {
    const match = value.match(/^RA2TSREPL_v(\d+)$/);
    if (!match || match.length < 2) throw new Error('Unknown replay format');
    return Number(match[1]);
  }

  getEndTag(): string {
    return 'END';
  }
}
