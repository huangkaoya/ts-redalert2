import * as __dep0 from './ScreenType';
import type { GameOptions } from '../../network/gameopt/Parser';
import type { IrcTransportCandidate } from '../../network/IrcConnection';
import type { ScreenRoute } from './ScreenRoute';
(function (e) {
  0;
})(__dep0);

interface RootGameScreenParamsBase {
  gameId: string;
  timestamp: number;
  playerName: string;
  tournament: boolean;
  mapTransfer: boolean;
  gservUrl: string;
  gservTransports?: IrcTransportCandidate[];
  returnTo?: ScreenRoute;
}

export type RootGameScreenParams =
  | (RootGameScreenParamsBase & {
      create: true;
      gameOpts: GameOptions;
      singlePlayer: boolean;
      createPrivateGame?: boolean;
    })
  | (RootGameScreenParamsBase & {
      create: false;
      gameOpts?: never;
      singlePlayer?: never;
      createPrivateGame?: never;
    });

/** Parameters parsed from the top-level replay route before Gui starts. */
export type RootReplayRouteOptions = {
  replayId?: string;
  replayUrl?: string;
};
