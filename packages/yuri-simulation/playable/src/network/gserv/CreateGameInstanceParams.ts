export interface CreateGameInstanceParams {
  gameId: string;
  hostName: string;
  channelName?: string;
  maxPlayers?: number;
  password?: string;
  version?: string;
  gameOpts?: string;
}
