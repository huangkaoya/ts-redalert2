import * as DataStreamModule from '../../data/DataStream';
import * as ObjectTypeModule from '../../engine/type/ObjectType';
import * as gameOptConstants from '../../game/gameopts/constants';
import * as typeGuard from '../../util/typeGuard';
import type { GameOptions } from '../gameopt/Parser';
import type { GameResClientInfo } from './GameResClientInfo';
import type { GameResGameInfo } from './GameResGameInfo';
import { GameResPlayerInfo } from './GameResPlayerInfo';
import { GameResType } from './GameResType';

type DataStreamLike = {
  buffer: ArrayBuffer;
  byteOffset: number;
  byteLength: number;
  position: number;
  readUint8Array(byteLength: number): Uint8Array;
  readUint16(endian?: number | boolean): number;
  readUint32(endian?: number | boolean): number;
  readString(byteLength: number, encoding?: string): string;
  readCString(byteLength: number): string;
  writeCString(value: string, byteLength: number): void;
  writeString(value: string, encoding?: string, byteLength?: number): void;
  writeUint8Array(value: Uint8Array | number[]): void;
  writeUint16(value: number, endian?: number | boolean): void;
  writeUint32(value: number, endian?: number | boolean): void;
};

const DataStream: {
  new (data?: Uint8Array): DataStreamLike;
  BIG_ENDIAN: boolean | number;
} = DataStreamModule.DataStream;
const ObjectType: {
  Building: number;
  Infantry: number;
  Aircraft: number;
  Vehicle: number;
} = ObjectTypeModule.ObjectType;
const OBS_COUNTRY_ID: number = gameOptConstants.OBS_COUNTRY_ID;
const isNotNullOrUndefined: <T>(value: T | null | undefined) => value is T = typeGuard.isNotNullOrUndefined;

enum GameResFieldType {
  Byte = 1,
  Boolean = 2,
  Time = 5,
  Int = 6,
  String = 7,
}

type FlatValue = [GameResFieldType, number | boolean | string];
type FlatGameRes = Record<string, FlatValue | undefined>;

type GamePlayer = {
  name: string;
  buildingsCaptured: number;
  buildings: { size: number };
  cratesPickedUp: number;
  credits: number;
  creditsGained: number;
  color: { asHex(): string };
  country: { id: number; side: number };
  startLocation: number;
  defeated: boolean;
  resigned: boolean;
  dropped: boolean;
  getUnitsBuilt(type: number): number;
  getUnitsKilled(type: number): number;
  getOwnedObjectsByType(type: number): unknown[];
};

type GameLike = {
  id: string;
  startTimestamp: number;
  currentTime: number;
  gameOpts: GameOptions;
  rules: {
    colors: Map<unknown, { asHex(): string }>;
  };
  alliances: {
    getAllies(player: GamePlayer): GamePlayer[];
  };
  stalemateDetectTrait?: {
    isStale(): boolean;
    getCountdownTicks(): number;
  };
  getPlayerByName(name: string): GamePlayer;
};

export class GameRes {
  game!: GameResGameInfo;
  client!: GameResClientInfo;
  players: GameResPlayerInfo[] = [];

  fromGame(game: GameLike, tournament: boolean, client: GameResClientInfo): this {
    const gameOpts = game.gameOpts;
    const players = game.gameOpts.humanPlayers
      .filter((player) => player.countryId !== OBS_COUNTRY_ID)
      .map((player) => game.getPlayerByName(player.name));

    this.game = {
      id: game.id,
      startTime: game.startTimestamp,
      duration: Math.floor(game.currentTime / 1000),
      speed: 6 - gameOpts.gameSpeed,
      players: players.length,
      mapName: gameOpts.mapName,
      mapDigest: gameOpts.mapDigest,
      unitCount: gameOpts.unitCount,
      cratesAppear: gameOpts.cratesAppear,
      credits: gameOpts.credits,
      tournament,
      shortGame: gameOpts.shortGame,
      superWeapons: gameOpts.superWeapons,
      aiPlayers: gameOpts.aiPlayers.filter(isNotNullOrUndefined).length,
      gameMode: gameOpts.gameMode,
      buildOffAlly: gameOpts.buildOffAlly,
      mcvRepacks: gameOpts.mcvRepacks,
      destroyableBridges: gameOpts.destroyableBridges,
      multiEngineer: gameOpts.multiEngineer,
      noDogEngiKills: gameOpts.noDogEngiKills,
      instantCapture: gameOpts.instantCapture,
      delayedOils: gameOpts.delayedOils,
    };
    this.client = client;

    const playerTeams = this.computePlayerTeams(game, players);
    this.players = players.map((player) => ({
      buildingsBuilt: player.getUnitsBuilt(ObjectType.Building),
      buildingsCaptured: player.buildingsCaptured,
      buildingsKilled: player.getUnitsKilled(ObjectType.Building),
      buildingsLeft: player.buildings.size,
      color: 2 * [...game.rules.colors.values()].findIndex((color) => color.asHex() === player.color.asHex()) + 1,
      cratesFound: player.cratesPickedUp,
      endCredits: player.credits,
      creditsGained: player.creditsGained,
      infantryBuilt: player.getUnitsBuilt(ObjectType.Infantry),
      infantryKilled: player.getUnitsKilled(ObjectType.Infantry),
      infantryLeft: player.getOwnedObjectsByType(ObjectType.Infantry).length,
      lostConnection: player.name === client.accountName && client.suddenDisconnect,
      name: player.name,
      planesBuilt: player.getUnitsBuilt(ObjectType.Aircraft),
      planesKilled: player.getUnitsKilled(ObjectType.Aircraft),
      planesLeft: player.getOwnedObjectsByType(ObjectType.Aircraft).length,
      unitsBuilt: player.getUnitsBuilt(ObjectType.Vehicle),
      unitsKilled: player.getUnitsKilled(ObjectType.Vehicle),
      unitsLeft: player.getOwnedObjectsByType(ObjectType.Vehicle).length,
      completionStatus: this.getCompletionStatus(player, game, this.client, players.length),
      country: player.country.id,
      side: player.country.side,
      team: playerTeams.get(player) ?? 0,
      startPos: player.startLocation,
    }));

    return this;
  }

  computePlayerTeams(game: GameLike, players: GamePlayer[]): Map<GamePlayer, number> {
    const teams = new Map<GamePlayer, number>();
    let teamId = 0;
    for (const player of players) {
      if (!teams.has(player)) {
        teams.set(player, teamId);
        for (const ally of game.alliances.getAllies(player)) {
          if (!teams.has(ally)) teams.set(ally, teamId);
        }
        teamId++;
      }
    }
    return teams;
  }

  getCompletionStatus(player: GamePlayer, game: GameLike, client: GameResClientInfo, playerCount: number): GameResType {
    return client.finished
      ? game.stalemateDetectTrait?.isStale() && game.stalemateDetectTrait.getCountdownTicks() === 0
        ? GameResType.Draw
        : !player.defeated || game.alliances.getAllies(player).some((ally) => !ally.defeated)
          ? GameResType.Win
          : player.resigned
            ? GameResType.Resign
            : player.dropped
              ? GameResType.Disconnect
              : GameResType.Loss
      : client.outOfSync
        ? GameResType.Disconnect
        : playerCount > 2
          ? client.accountName !== player.name
            ? GameResType.Playing
            : client.quit
              ? GameResType.Resign
              : GameResType.Disconnect
          : client.accountName !== player.name
            ? GameResType.Win
            : client.quit
              ? GameResType.Resign
              : player.defeated
                ? GameResType.Loss
                : GameResType.Disconnect;
  }

  toFlat(): FlatGameRes {
    return {
      AFPS: [GameResFieldType.Int, this.client.avgFps],
      APNG: [GameResFieldType.Int, this.client.avgRtt],
      AIPL: [GameResFieldType.Int, this.game.aiPlayers],
      CRAT: [GameResFieldType.Boolean, this.game.cratesAppear],
      DURA: [GameResFieldType.Int, this.game.duration],
      FINI: [GameResFieldType.Boolean, this.client.finished],
      GSKU: [GameResFieldType.Int, this.client.gameSku],
      CRED: [GameResFieldType.Int, this.game.credits],
      OOSY: [GameResFieldType.Boolean, this.client.outOfSync],
      PLRS: [GameResFieldType.Int, this.game.players],
      PNGR: [GameResFieldType.Int, this.client.pingsRecv],
      PNGS: [GameResFieldType.Int, this.client.pingsSent],
      SCEN: [GameResFieldType.String, this.game.mapName],
      SHRT: [GameResFieldType.Boolean, this.game.shortGame],
      SPED: [GameResFieldType.Int, this.game.speed],
      SUPR: [GameResFieldType.Boolean, this.game.superWeapons],
      TIME: [GameResFieldType.Time, this.game.startTime],
      TRNY: [GameResFieldType.Boolean, this.game.tournament],
      UNIT: [GameResFieldType.Int, this.game.unitCount],
      VERS: [GameResFieldType.String, this.client.clientVers],
      MODE: [GameResFieldType.Int, this.game.gameMode],
      BAMR: [GameResFieldType.Int, Number(this.game.mcvRepacks) + 2 * Number(this.game.buildOffAlly)],
      MAPC: [GameResFieldType.String, this.game.mapDigest],
      GMID: [GameResFieldType.String, this.game.id],
      SNAM: [GameResFieldType.String, this.client.accountName],
      DSTB: [GameResFieldType.Boolean, this.game.destroyableBridges],
      MENG: [GameResFieldType.Boolean, this.game.multiEngineer],
      DOGK: [GameResFieldType.Boolean, this.game.noDogEngiKills],
      ICAP: [GameResFieldType.Boolean, this.game.instantCapture],
      DOIL: [GameResFieldType.Boolean, this.game.delayedOils],
      ...this.players
        .map((player, index) => ({
          ['BLB' + index]: [GameResFieldType.Time, player.buildingsBuilt] as FlatValue,
          ['BLC' + index]: [GameResFieldType.Int, player.buildingsCaptured] as FlatValue,
          ['BLK' + index]: [GameResFieldType.Time, player.buildingsKilled] as FlatValue,
          ['BLL' + index]: [GameResFieldType.Time, player.buildingsLeft] as FlatValue,
          ['COL' + index]: [GameResFieldType.Int, player.color] as FlatValue,
          ['CRA' + index]: [GameResFieldType.Int, player.cratesFound] as FlatValue,
          ['CRD' + index]: [GameResFieldType.Time, player.endCredits] as FlatValue,
          ['HRV' + index]: [GameResFieldType.Int, player.creditsGained] as FlatValue,
          ['INB' + index]: [GameResFieldType.Time, player.infantryBuilt] as FlatValue,
          ['INK' + index]: [GameResFieldType.Time, player.infantryKilled] as FlatValue,
          ['INL' + index]: [GameResFieldType.Time, player.infantryLeft] as FlatValue,
          ['LCN' + index]: [GameResFieldType.Boolean, player.lostConnection] as FlatValue,
          ['NAM' + index]: [GameResFieldType.String, player.name] as FlatValue,
          ['PLB' + index]: [GameResFieldType.Time, player.planesBuilt] as FlatValue,
          ['PLK' + index]: [GameResFieldType.Time, player.planesKilled] as FlatValue,
          ['PLL' + index]: [GameResFieldType.Time, player.planesLeft] as FlatValue,
          ['UNB' + index]: [GameResFieldType.Time, player.unitsBuilt] as FlatValue,
          ['UNK' + index]: [GameResFieldType.Time, player.unitsKilled] as FlatValue,
          ['UNL' + index]: [GameResFieldType.Time, player.unitsLeft] as FlatValue,
          ['CMP' + index]: [GameResFieldType.Int, player.completionStatus] as FlatValue,
          ['CTY' + index]: [GameResFieldType.Int, player.country] as FlatValue,
          ['SID' + index]: [GameResFieldType.Int, player.side] as FlatValue,
          ['TID' + index]: [GameResFieldType.Int, player.team] as FlatValue,
          ['STP' + index]: [GameResFieldType.Int, player.startPos] as FlatValue,
        }))
        .reduce<FlatGameRes>((flat, playerFlat) => ({ ...flat, ...playerFlat }), {}),
    };
  }

  fromFlat(flat: FlatGameRes): void {
    const readNumber = (value: FlatValue | 0 | undefined): number =>
      Array.isArray(value) && (value[0] === GameResFieldType.Int || value[0] === GameResFieldType.Time) ? Number(value[1]) : 0;
    const readBoolean = (value: FlatValue | undefined): boolean => Array.isArray(value) && value[0] === GameResFieldType.Boolean && Boolean(value[1]);
    const readString = (value: FlatValue | undefined): string => (Array.isArray(value) && value[0] === GameResFieldType.String ? String(value[1]) : '');

    const playerCount = readNumber(flat.PLRS);
    const bamr = readNumber(flat.BAMR);
    const mcvRepacks = Boolean(1 & bamr);
    const buildOffAlly = Boolean(2 & bamr);

    this.game = {
      aiPlayers: readNumber(flat.AIPL),
      cratesAppear: readBoolean(flat.CRAT),
      duration: readNumber(flat.DURA),
      credits: readNumber(flat.CRED),
      id: readString(flat.GMID),
      players: playerCount,
      mapName: readString(flat.SCEN),
      shortGame: readBoolean(flat.SHRT),
      speed: readNumber(flat.SPED),
      superWeapons: readBoolean(flat.SUPR),
      startTime: readNumber(flat.TIME),
      tournament: readBoolean(flat.TRNY),
      unitCount: readNumber(flat.UNIT),
      gameMode: readNumber(flat.MODE),
      buildOffAlly,
      mcvRepacks,
      mapDigest: readString(flat.MAPC),
      destroyableBridges: flat.DSTB === undefined || readBoolean(flat.DSTB),
      multiEngineer: flat.MENG !== undefined && readBoolean(flat.MENG),
      noDogEngiKills: flat.DOGK !== undefined && readBoolean(flat.DOGK),
      instantCapture: flat.ICAP === undefined || readBoolean(flat.ICAP),
      delayedOils: flat.DOIL !== undefined && readBoolean(flat.DOIL),
    };

    this.players = new Array(playerCount).fill(0).map((_, index) => ({
      buildingsBuilt: readNumber(flat['BLB' + index]),
      buildingsCaptured: readNumber(flat['BLC' + index]),
      buildingsKilled: readNumber(flat['BLK' + index]),
      buildingsLeft: readNumber(flat['BLL' + index]),
      color: readNumber(flat['COL' + index]),
      cratesFound: readNumber(flat['CRA' + index]),
      endCredits: readNumber(flat['CRD' + index]),
      creditsGained: flat['HRV' + index] !== undefined ? readNumber(flat['HRV' + index]) : -1,
      infantryBuilt: readNumber(flat['INB' + index]),
      infantryKilled: readNumber(flat['INK' + index]),
      infantryLeft: readNumber(flat['INL' + index]),
      lostConnection: readBoolean(flat['LCN' + index]),
      name: readString(flat['NAM' + index]),
      planesBuilt: readNumber(flat['PLB' + index]),
      planesKilled: readNumber(flat['PLK' + index]),
      planesLeft: readNumber(flat['PLL' + index]),
      unitsBuilt: readNumber(flat['UNB' + index]),
      unitsKilled: readNumber(flat['UNK' + index]),
      unitsLeft: readNumber(flat['UNL' + index]),
      completionStatus: readNumber(flat['CMP' + index]) as GameResType,
      country: readNumber(flat['CTY' + index]),
      side: readNumber(flat['SID' + index]),
      team: readNumber(flat['TID' + index]),
      startPos: flat['STP' + index] !== undefined ? readNumber(flat['STP' + index]) : -1,
    }));

    const accountName = readString(flat.SNAM);
    const accountPlayer = this.players.find((player) => player.name === accountName);
    this.client = {
      avgFps: readNumber(flat.AFPS),
      avgRtt: readNumber(flat.APNG ?? 0),
      finished: readBoolean(flat.FINI),
      gameSku: readNumber(flat.GSKU),
      outOfSync: readBoolean(flat.OOSY),
      pingsRecv: readNumber(flat.PNGR),
      pingsSent: readNumber(flat.PNGS),
      clientVers: readString(flat.VERS),
      quit: accountPlayer?.completionStatus === GameResType.Resign,
      accountName,
      suddenDisconnect: accountPlayer?.lostConnection ?? false,
    };
  }

  toBinary(): Uint8Array {
    const payloadStream = new DataStream();
    const flat = this.toFlat();
    for (const fieldName of Object.keys(flat)) {
      const value = flat[fieldName];
      if (!value) continue;
      const [type, data] = value;
      this.writeType(type, fieldName, data, payloadStream);
    }

    const packetStream = new DataStream();
    packetStream.writeUint16(payloadStream.byteLength + 4, DataStream.BIG_ENDIAN);
    packetStream.writeUint16(0);
    packetStream.writeUint8Array(new Uint8Array(payloadStream.buffer, payloadStream.byteOffset, payloadStream.byteLength));
    return new Uint8Array(packetStream.buffer, packetStream.byteOffset, packetStream.byteLength);
  }

  fromBinary(data: Uint8Array): this {
    const stream = new DataStream(data);
    const payloadLength = stream.readUint16(DataStream.BIG_ENDIAN) - 4;
    if (stream.readUint16() !== 0) throw new Error('Invalid game res packet. Second byte should be 0.');

    const flat: FlatGameRes = {};
    while (payloadLength && stream.position <= payloadLength - 4) {
      const { fieldName, type, data } = this.readType(stream);
      if (data !== undefined) flat[fieldName] = [type, data];
    }
    this.fromFlat(flat);
    return this;
  }

  writeType(type: GameResFieldType, fieldName: string, data: number | boolean | string, stream: DataStreamLike): void {
    if (fieldName.length > 4) throw new Error(`Field "${fieldName}" must not exceed 4 characters`);

    stream.writeString(fieldName, 'ASCII', 4);
    stream.writeUint16(type, DataStream.BIG_ENDIAN);
    switch (type) {
      case GameResFieldType.Byte:
        stream.writeUint16(1, DataStream.BIG_ENDIAN);
        stream.writeUint32(Number(data), DataStream.BIG_ENDIAN);
        return;
      case GameResFieldType.Boolean:
        stream.writeUint16(1, DataStream.BIG_ENDIAN);
        stream.writeUint8Array([data ? 1 : 0, 0, 0, 0]);
        return;
      case GameResFieldType.Time:
      case GameResFieldType.Int:
        stream.writeUint16(4, DataStream.BIG_ENDIAN);
        stream.writeUint32(Number(data), DataStream.BIG_ENDIAN);
        return;
      case GameResFieldType.String: {
        const length = String(data).length + 1;
        stream.writeUint16(length, DataStream.BIG_ENDIAN);
        stream.writeCString(String(data), 4 * Math.ceil(length / 4));
        return;
      }
      default:
        throw new Error(`Unhandled type "${type}"`);
    }
  }

  readType(stream: DataStreamLike): { fieldName: string; type: GameResFieldType; data?: number | boolean | string } {
    const fieldName = stream.readString(4, 'ASCII');
    const type = stream.readUint16(DataStream.BIG_ENDIAN) as GameResFieldType;
    const length = stream.readUint16(DataStream.BIG_ENDIAN);
    let data: number | boolean | string | undefined;

    switch (type) {
      case GameResFieldType.Byte:
        data = stream.readUint32(DataStream.BIG_ENDIAN);
        break;
      case GameResFieldType.Boolean:
        data = Boolean(stream.readUint8Array(4)[0]);
        break;
      case GameResFieldType.Time:
      case GameResFieldType.Int:
        data = stream.readUint32(DataStream.BIG_ENDIAN);
        break;
      case GameResFieldType.String:
        data = stream.readCString(4 * Math.ceil(length / 4));
        break;
      default:
        console.warn(`Unknown game res field type "${type}"`);
        stream.position += length;
        data = undefined;
    }

    return {
      fieldName,
      type,
      data,
    };
  }
}
