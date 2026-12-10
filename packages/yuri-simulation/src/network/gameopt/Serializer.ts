import * as DataStreamModule from '../../data/DataStream';
import { getOfficialMapSimplifiedTitle } from '../../data/OfficialMapSimplifiedTitles';
import * as Base64Module from '../../util/Base64';
import * as stringUtil from '../../util/string';
import type { LoadInfo } from './LoadInfoParser';
import { FileNameEncoder } from './FileNameEncoder';
import { MapNameLegacyEncoder } from './MapNameLegacyEncoder';
import { encodeAiDifficulty, getAiSlotToken } from './AiSlotCodec';
import type { GameOptions } from './Parser';
import { resolveRaceSettings } from '../../game/race/RaceSettings';
import { isRaceGameModeId } from '../../game/race/RaceMode';
import { REPEAT_CAPTURE_REPLAY_OPTION } from '../../game/gameopts/constants';
import { encodeSkirmishTestMode, SKIRMISH_TEST_MODE_OPTION_PREFIX } from './SkirmishTestModeCodec';
import { buildDisplayNamesPayloadForUsers } from '../../util/nicknameCodec';
import type { PingInfo } from './PingInfo';
import type { SlotInfo } from './SlotInfo';
import { SlotType } from './SlotInfo';
import type { PlayerActionPayload } from '../gamestate/PlayerActionPayload';

type DataStreamWriter = {
  position: number;
  byteLength: number;
  writeUint8(value: number): void;
  writeUint16(value: number, endian?: number): void;
  writeUint8Array(value: Uint8Array | number[]): void;
  toUint8Array(): Uint8Array;
};

const DataStream: {
  new (): DataStreamWriter;
} = DataStreamModule.DataStream;
const Base64: {
  encode(value: string): string;
} = Base64Module.Base64;
const binaryStringToUint8Array: (value: string) => Uint8Array = stringUtil.binaryStringToUint8Array;
const utf16ToBinaryString: (value: string) => string = stringUtil.utf16ToBinaryString;

export class Serializer {
  static MAX_ACTION_PAYLOAD_SIZE = 65536;

  serializeOptions(options: GameOptions, legacyMapName = false, localSkirmishReplay = false): string {
    const gameMode = options.gameMode;
    const wireMapTitle = options.mapOfficial && getOfficialMapSimplifiedTitle(options.mapName) ? options.mapName : options.mapTitle;
    const mapTitle = legacyMapName
      ? new MapNameLegacyEncoder().encode(wireMapTitle)
      : Base64.encode(utf16ToBinaryString(wireMapTitle));
    const mapName = new FileNameEncoder().encode(options.mapName);
    const unknown = options.unknown?.split(',').filter((part) =>
      part !== REPEAT_CAPTURE_REPLAY_OPTION && !part.startsWith(SKIRMISH_TEST_MODE_OPTION_PREFIX)).join(',');
    const gameData = [
      '0',
      '0',
      6 - options.gameSpeed,
      options.credits,
      options.unitCount,
      Number(options.shortGame),
      Number(options.superWeapons),
      Number(options.buildOffAlly),
      Number(options.mcvRepacks),
      Number(options.cratesAppear),
      gameMode,
      Number(options.hostTeams ?? false),
      mapTitle,
      options.maxSlots,
      Number(options.mapOfficial),
      options.mapSizeBytes,
      mapName,
      options.mapDigest,
      Number(options.destroyableBridges),
      Number(options.multiEngineer),
      Number(options.noDogEngiKills),
      Number(options.instantCapture),
      Number(options.delayedOils),
      ...(options.ranked ? ['RA2WEB_RANKED=1'] : []),
      ...(isRaceGameModeId(gameMode) ? [(() => {
        const value = resolveRaceSettings(options.raceSettings);
        return `RA2WEB_RACE=${value.laps}/${value.respawnSeconds}/${value.crateSeconds}`;
      })()] : []),
      ...(options.campaignId ? [`RA2WEB_CAMPAIGN=${options.campaignId}`] : []),
      ...(options.campaignDifficulty ? [`RA2WEB_CAMPAIGN_DIFFICULTY=${options.campaignDifficulty}`] : []),
      ...(localSkirmishReplay && options.repeatCapture === true ? [REPEAT_CAPTURE_REPLAY_OPTION] : []),
      ...(localSkirmishReplay && options.testMode ? [encodeSkirmishTestMode(options.testMode)] : []),
      ...(() => {
        const displayMap = buildDisplayNamesPayloadForUsers(options.humanPlayers.map((p) => p.name));
        if (!displayMap) return [];
        const encoded = Base64.encode(utf16ToBinaryString(JSON.stringify(displayMap)));
        return [`RA2WEB_DN=${encoded}`];
      })(),
      ...(unknown ? [unknown] : []),
    ].join(',');

    return (
      gameData +
      `:${options.humanPlayers
        .map((player) => '' + player.name + `,${player.countryId},${player.colorId},${player.startPos},${player.teamId},0,0,0`)
        .join(',')}:@:${this.serializeAiOpts(options.aiPlayers)},`
    );
  }

  serializeAiOpts(players: GameOptions['aiPlayers']): string {
    return players
      .map((player) =>
        player ? `${encodeAiDifficulty(player.difficulty)},${player.countryId},${player.colorId},${player.startPos},${player.teamId}` : '0,-1,-1,-1,-1',
      )
      .join(',');
  }

  serializePingData(pings: PingInfo[]): string {
    return pings.length + ',' + pings.map((ping) => ping.playerName + ',' + ping.ping).join(',');
  }

  serializeSlotData(slots: SlotInfo[]): string {
    return (
      slots
        .map((slot) => {
          if (slot.type === SlotType.Closed) return '@Closed@';
          if (slot.type === SlotType.Open) return '@Open@';
          if (slot.type === SlotType.OpenObserver) return '@OpenObserver@';
          if (slot.type === SlotType.Ai) {
            const token = getAiSlotToken(slot.difficulty);
            if (token) return token;
          } else if (slot.type === SlotType.Player) return slot.name;
          throw new Error('Unexpected slot info with type ' + SlotType[slot.type]);
        })
        .join(',') + ','
    );
  }

  serializeLoadInfo(loadInfo: LoadInfo[]): string {
    return loadInfo.map((info) => [info.name, info.status, info.loadPercent, info.ping, info.lagAllowanceMillis].join(',')).join(',');
  }

  serializePlayerActions(actions: PlayerActionPayload[]): Uint8Array {
    const stream = new DataStream();
    stream.writeUint8(actions.length);
    for (const { id, params } of actions) {
      stream.writeUint8(id);
      stream.writeUint16(params.byteLength);
      if (params.byteLength > 0) {
        if (params.byteLength > Serializer.MAX_ACTION_PAYLOAD_SIZE - stream.position) {
          console.error(`Action #${id} payload exceeds max data size`, params);
          throw new RangeError('Maximum payload data size exceeded');
        }
        stream.writeUint8Array(params);
      }
    }
    return stream.toUint8Array();
  }

  serializeAllPlayerActions(stream: DataStreamWriter, playerActions: Map<number, PlayerActionPayload[]>): void {
    stream.writeUint8(playerActions.size);
    for (const [playerId, actions] of playerActions) {
      stream.writeUint8(playerId);
      const payload = this.serializePlayerActions(actions);
      stream.writeUint16(payload.byteLength);
      if (payload.byteLength > 0) {
        if (payload.byteLength > Serializer.MAX_ACTION_PAYLOAD_SIZE) {
          console.error(`Player #${playerId} actions payload exceeds max data size`, actions);
          throw new RangeError('Maximum payload data size exceeded');
        }
        stream.writeUint8Array(payload);
      }
    }
  }

  serializeMapData(data: string): Uint8Array {
    return binaryStringToUint8Array(data);
  }
}
