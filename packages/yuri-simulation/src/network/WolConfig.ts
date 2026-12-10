import { LadderQueueType } from './ladder/wladderConfig';

const GLOBAL_CHANNEL_PASS = 'zotclot9';

export const MATCH_BOT_NAME = 'matchbot';
export const MIN_USERNAME_LEN = 2;
export const MAX_USERNAME_LEN = 15;
export const MIN_PASS_LEN = 8;
export const MAX_PASS_LEN = 128;
export const MAX_MAP_TRANSFER_BYTES = 2097152;

export enum ClientType {
  Cdral2 = 0,
}

export type ClientSettings = {
  sku: number;
  channelType: number;
  qmChanIds: Map<LadderQueueType, number>;
};

export class WolConfig {
  static allClientSettings = new Map<ClientType, ClientSettings>().set(ClientType.Cdral2, {
    sku: 16640,
    channelType: 45,
    qmChanIds: new Map<LadderQueueType, number>()
      .set(LadderQueueType.Solo1v1, 50)
      .set(LadderQueueType.Team2v2, 51),
  });

  clientType: ClientType;
  clientSettings: ClientSettings;

  static skuToClientType(sku: number) {
    return [...WolConfig.allClientSettings.entries()].find(([, settings]) => settings.sku === sku)?.[0];
  }

  static factory(clientType: ClientType) {
    const settings = WolConfig.allClientSettings.get(clientType);
    if (!settings) throw new Error(`Unhandled client type "${ClientType[clientType]}"`);
    return new this(clientType, settings);
  }

  constructor(clientType: ClientType, clientSettings: ClientSettings) {
    this.clientType = clientType;
    this.clientSettings = clientSettings;
  }

  getClientSku() {
    return this.clientSettings.sku;
  }

  getClientChannelType() {
    return this.clientSettings.channelType;
  }

  getGlobalChannelPass() {
    return GLOBAL_CHANNEL_PASS;
  }

  getQuickMatchBotName() {
    return MATCH_BOT_NAME;
  }

  getAllQuickMatchChannelIds() {
    return [...this.clientSettings.qmChanIds.values()];
  }

  getQuickMatchChannelId(ladderQueueType: LadderQueueType) {
    const channelId = this.clientSettings.qmChanIds.get(ladderQueueType);
    if (channelId === undefined) {
      throw new Error(`Client type ${this.clientType} doesn't have a configured channel for ladder=` + ladderQueueType);
    }
    return channelId;
  }
}
