import { Base64 } from './util/Base64';
import type { IrcTransportCandidate } from './network/IrcConnection';

export type GameRouteParams = {
  gameId: string;
  gameTimestamp: number;
  gservUrl: string;
  gservTransports?: IrcTransportCandidate[];
  playerName: string;
  gameOpts?: string;
  tournament?: boolean;
};

let __export_RouteHelper: typeof r;
class r {
  static modQueryStringName = 'mod';
  static getGameRoute(params: GameRouteParams): string {
    return '#/game/' + Base64.encode(JSON.stringify({ gameId: params.gameId, gameTimestamp: params.gameTimestamp, gservUrl: params.gservUrl, gservTransports: params.gservTransports, playerName: params.playerName, gameOpts: params.gameOpts, tournament: params.tournament }));
  }
  static extractGameParams(value: string): GameRouteParams { return JSON.parse(Base64.decode(value)) as GameRouteParams; }
}
__export_RouteHelper = r;
export { __export_RouteHelper as RouteHelper };
