import type { GameOptions } from '../../network/gameopt/Parser';
import type { IrcConnectTarget, IrcTransportCandidate } from '../../network/IrcConnection';
import { ServerRegions } from '../../network/ServerRegions';
import { Controller } from './Controller';
import { type RootGameScreenParams } from './ScreenParamsMap';
import { ScreenType } from './ScreenType';
import { type ScreenRoute } from './ScreenRoute';
import { SinglePlayerAccessGuard, type AuthorizeSinglePlayer } from './SinglePlayerAccessGuard';

let __export_RootController: typeof RootController;
class RootController extends Controller<ScreenType> {
  serverRegions: ServerRegions;
  private readonly singlePlayerAccess: SinglePlayerAccessGuard;
  private navigationEpoch = 0;
  private accessEpoch = 0;

  constructor(serverRegions: ServerRegions, authorizeSinglePlayer?: AuthorizeSinglePlayer) {
    super();
    this.serverRegions = serverRegions;
    this.singlePlayerAccess = new SinglePlayerAccessGuard(authorizeSinglePlayer);
  }

  async goToScreenBlocking(screenType: ScreenType, params?: unknown): Promise<void> {
    if (!this.singlePlayerAccess.enabled) return super.goToScreenBlocking(screenType, params);
    const epoch = ++this.navigationEpoch;
    ++this.accessEpoch;
    this.singlePlayerAccess.cancel();
    return this.queueNavigation(async () => {
      if (this.isDestroyed || epoch !== this.navigationEpoch) return;
      while (this.screenStack.length) {
        await this.leaveCurrentScreen();
        if (this.isDestroyed || epoch !== this.navigationEpoch) return;
      }
      await this.pushScreen(screenType, params);
    });
  }

  goToScreen(screenType: ScreenType, params?: unknown): void {
    super.goToScreen(screenType, params);
  }

  async pushScreen(screenType: ScreenType, params?: unknown): Promise<void> {
    if (this.isDestroyed) return;
    const epoch = ++this.accessEpoch;
    this.singlePlayerAccess.cancel();
    const game = params as Partial<RootGameScreenParams> | undefined;
    if (this.singlePlayerAccess.enabled && screenType === ScreenType.Game && game?.create === true && game.singlePlayer === true) {
      const allowed = await this.singlePlayerAccess.check();
      if (this.isDestroyed || epoch !== this.accessEpoch || allowed === undefined) return;
      if (!allowed) {
        await super.pushScreen(ScreenType.MainMenuRoot, undefined);
        return;
      }
    }
    return super.pushScreen(screenType, params);
  }

  async popScreen(params?: unknown): Promise<void> {
    ++this.accessEpoch;
    this.singlePlayerAccess.cancel();
    return super.popScreen(params);
  }

  destroy(): void {
    ++this.accessEpoch;
    this.singlePlayerAccess.cancel();
    super.destroy();
  }

  createGame(
    gameId: string,
    timestamp: number,
    gameServer: IrcConnectTarget | undefined,
    playerName: string,
    gameOpts: GameOptions,
    singlePlayer: boolean,
    tournament: boolean,
    mapTransfer = false,
    createPrivateGame = false,
    returnTo?: ScreenRoute,
  ): void {
    if (!this.serverRegions) throw new Error('Server regions must be loaded first');
    let gservUrl = '';
    let gservTransports: IrcTransportCandidate[] | undefined;
    if (!singlePlayer) {
      if (!gameServer) throw new Error('Game server must be set for a multiplayer game');
      if ('string' == typeof gameServer) gservUrl = gameServer;
      else (
        (gservUrl = gameServer.gservUrl || gameServer.url || ''),
        (gservTransports = gameServer.gservTransports || gameServer.transports)
      );
    }
    const params: RootGameScreenParams = {
      create: !0,
      gameId,
      timestamp,
      playerName,
      gameOpts,
      singlePlayer,
      tournament,
      mapTransfer,
      createPrivateGame,
      gservUrl,
      gservTransports,
      returnTo,
    };
    this.goToScreen(ScreenType.Game, params);
  }

  joinGame(
    gameId: string,
    timestamp: number,
    gameServer: IrcConnectTarget | undefined,
    playerName: string,
    tournament: boolean,
    mapTransfer = false,
    returnTo?: ScreenRoute,
  ): void {
    if (!this.serverRegions) throw new Error('Server regions must be loaded first');
    const gservUrl = 'string' == typeof gameServer ? gameServer : gameServer?.gservUrl || gameServer?.url || '';
    const gservTransports = 'string' == typeof gameServer ? void 0 : gameServer?.gservTransports || gameServer?.transports;
    const params: RootGameScreenParams = {
      create: false,
      gameId,
      timestamp,
      playerName,
      tournament,
      mapTransfer,
      gservUrl,
      gservTransports,
      returnTo,
    };
    this.goToScreen(ScreenType.Game, params);
  }
}
__export_RootController = RootController;
export { __export_RootController as RootController };
