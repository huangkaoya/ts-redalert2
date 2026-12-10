import * as React from 'react';
import { ErrorHandler } from '../../../../ErrorHandler';
import { LocalPrefs, StorageKey } from '../../../../LocalPrefs';
import { MapTransferService } from '../../../../network/MapTransferService';
import { ServerRegions, type ServerRegion } from '../../../../network/ServerRegions';
import { WGameResService } from '../../../../network/WGameResService';
import { WolError } from '../../../../network/WolError';
import type { WolLoginQueueUpdate } from '../../../../network/WolConnection';
import { WolService } from '../../../../network/WolService';
import { WLadderService } from '../../../../network/ladder/WLadderService';
import { RootController } from '../../RootController';
import { ScreenType as RootScreenType } from '../../ScreenType';
import { HtmlReactElement } from '../../../HtmlReactElement';
import { ReactFormat } from '../../../ReactFormat';
import { HtmlViewComponent } from '../../../jsx/HtmlView';
import { jsx } from '../../../jsx/jsx';
import { MessageBoxApi } from '../../../component/MessageBoxApi';
import { OperationCanceledError, type CancellationToken } from '@puzzl/core/lib/async/cancellation';
import { Task } from '@puzzl/core/lib/async/Task';
import { sleep } from '@puzzl/core/lib/async/sleep';
import { MainMenuRoute } from '../MainMenuRoute';
import { MainMenuScreen } from '../MainMenuScreen';
import type { LoginSuccessHandler, MainMenuJsxRenderer, MainMenuScreenController, MainMenuStrings } from '../MainMenuScreenTypes';
import { ScreenType } from '../ScreenType';
import { LoginBox, type LoginBoxApi, type LoginBoxProps } from './LoginBox';
import { ServerPings } from './ServerPings';
import { requestOnlineClientUpdate } from '../../../../pwa/generationGuard';
import { encodeWireNickname } from '../../../../util/nicknameCodec';

export interface LoginCredentials {
  user: string;
  pass: string;
  regionId: string;
}

export interface LoginScreenParams {
  afterLogin: LoginSuccessHandler;
  clearCredentials?: boolean;
  useCredentials?: LoginCredentials;
  forceUser?: string;
}

let lastLoginCredentials: LoginCredentials | undefined;

export class LoginScreen extends MainMenuScreen<MainMenuScreenController> {
  title: string;
  private params!: LoginScreenParams;
  private selectedRegion: ServerRegion | undefined;
  private serverPings!: InstanceType<typeof ServerPings>;
  private loginBoxApi: LoginBoxApi | null | undefined;
  private loginBox: HtmlReactElement<LoginBoxProps> | undefined;
  private serversUpdateTask: Task<void> | undefined;
  private isBusy: boolean | undefined;
  private formRendered: boolean | undefined;
  private needsServerListRefresh = false;

  constructor(
    private readonly wolService: WolService,
    private readonly wladderService: WLadderService,
    private readonly wgameresService: WGameResService,
    private readonly mapTransferService: MapTransferService,
    private readonly strings: MainMenuStrings,
    private readonly jsxRenderer: MainMenuJsxRenderer,
    private readonly messageBoxApi: InstanceType<typeof MessageBoxApi>,
    private readonly serverRegions: ServerRegions,
    private readonly serversUrl: string,
    private readonly breakingNewsUrl: string | undefined,
    private readonly wolLogger: ConstructorParameters<typeof ServerPings>[1],
    private readonly errorHandler: InstanceType<typeof ErrorHandler>,
    private readonly localPrefs: InstanceType<typeof LocalPrefs>,
    private readonly rootController: InstanceType<typeof RootController>,
    private readonly devMode: boolean,
  ) {
    super();
    this.title = this.strings.get('GUI:Login');
  }

  private readonly handleLoginSubmit = async (username: string, password: string): Promise<void> => {
    if (!this.isBusy && this.loginBoxApi && this.controller) {
      this.isBusy = true;
      const selectedRegion = this.selectedRegion;
      if (selectedRegion) {
        await this.controller.hideSidebarButtons();
        await this.login(username, password, selectedRegion.id);
      } else {
        this.isBusy = false;
      }
    }
  };

  async onEnter(params: LoginScreenParams): Promise<void> {
    this.params = params;
    this.formRendered = false;
    this.controller!.toggleMainVideo(false);
    if (params.clearCredentials) lastLoginCredentials = undefined;
    else if (params.useCredentials) lastLoginCredentials = params.useCredentials;

    try {
      await this.loadServerList();
    } catch (error) {
      this.handleWolError(error, this.strings.get('TXT_NO_SERV_LIST'), { fatal: true });
      return;
    }

    this.needsServerListRefresh = false;
    this.serverPings = new ServerPings(this.serverRegions, this.wolLogger);
    if (lastLoginCredentials && this.serverRegions.isAvailable(lastLoginCredentials.regionId)) {
      this.isBusy = true;
      this.login(lastLoginCredentials.user, lastLoginCredentials.pass, lastLoginCredentials.regionId);
    } else {
      this.isBusy = false;
      this.initView(true);
    }
  }

  async loadServerList(cancelToken?: CancellationToken): Promise<void> {
    let connectingMessageShown = false;
    const timeout = setTimeout(() => {
      this.messageBoxApi.show(this.strings.get('TXT_CONNECTING'), undefined);
      connectingMessageShown = true;
    }, 1000);
    try {
      const serverList = await this.wolService.loadServerList(this.serversUrl, cancelToken);
      if (cancelToken?.isCancelled()) return;
      this.serverRegions.load(serverList);
      if (this.selectedRegion) this.selectedRegion = this.serverRegions.getAll().find((region) => region.id === this.selectedRegion!.id);
    } finally {
      clearTimeout(timeout);
      if (connectingMessageShown) this.messageBoxApi.destroy();
    }
  }

  initView(updateServers = false): void {
    if (!this.controller) return;

    this.updateSidebarButtons();
    if (!this.isBusy) this.controller.showSidebarButtons();
    if (!this.selectedRegion) {
      const preferredRegionId = this.localPrefs.getItem(StorageKey.PreferredServerRegion);
      const preferredRegion =
        preferredRegionId && this.serverRegions.isAvailable(preferredRegionId)
          ? this.serverRegions.get(preferredRegionId)
          : this.serverRegions.getFirstAvailable();
      const pings = this.serverPings.pings;
      this.selectedRegion = !preferredRegion || (pings.has(preferredRegion) && pings.get(preferredRegion) === undefined) ? undefined : preferredRegion;
    }
    if (updateServers && !this.params.forceUser && this.selectedRegion) this.updateServers();
    const [mainComponent] = this.jsxRenderer.render(
      jsx(HtmlViewComponent, {
        width: '100%',
        height: '100%',
        component: LoginBox,
        props: {
          ref: (api: LoginBoxApi | null) => (this.loginBoxApi = api),
          regions: this.serverRegions.getAll(),
          selectedRegion: this.selectedRegion,
          selectedUser: this.params.forceUser,
          pings: this.serverPings.pings,
          breakingNewsUrl: this.breakingNewsUrl,
          strings: this.strings,
          onRegionChange: (regionId: string) => {
            this.selectedRegion = this.serverRegions.get(regionId);
            this.loginBox?.applyOptions((options) => (options.selectedRegion = this.selectedRegion));
            this.updateSidebarButtons();
          },
          onRegionDoubleClick: (regionId: string) => {
            this.selectedRegion = this.serverRegions.get(regionId);
            this.loginBox?.applyOptions((options) => (options.selectedRegion = this.selectedRegion));
            this.updateSidebarButtons();
            this.submitLoginForm();
          },
          onRequestRegionRefresh: () => {
            this.needsServerListRefresh = true;
            this.updateServers();
          },
          onSubmit: this.handleLoginSubmit,
          devMode: this.devMode,
        },
        innerRef: (element: HtmlReactElement<LoginBoxProps>) => (this.loginBox = element),
      }),
    );
    this.controller.setMainComponent(mainComponent);
    this.updateSidebarButtons();
    this.formRendered = true;
  }

  updateSidebarButtons(): void {
    this.controller?.setSidebarButtons([
      {
        label: this.strings.get('GUI:Login'),
        disabled: !this.selectedRegion,
        onClick: () => this.submitLoginForm(),
      },
      {
        label: this.strings.get('GUI:NewAccount'),
        disabled: !!this.params.forceUser,
        onClick: () => {
          this.controller?.goToScreen(ScreenType.NewAccount, {
            regionId: this.selectedRegion?.id,
            afterLogin: this.params.afterLogin,
          });
        },
      },
      {
        label: this.strings.get('GUI:Back'),
        isBottom: true,
        onClick: () => this.controller?.goToScreen(ScreenType.Home),
      },
    ]);
  }

  updateServers(): void {
    if (this.isBusy || this.serversUpdateTask) return;
    this.serverPings.pings.clear();
    this.handleServerPingsUpdate();
    this.serversUpdateTask = new Task<void>(async (cancelToken) => {
      if (!this.formRendered) await sleep(500, cancelToken);
      if (this.needsServerListRefresh) {
        this.needsServerListRefresh = false;
        try {
          await this.loadServerList(cancelToken);
        } catch (error) {
          this.handleWolError(error, this.strings.get('TXT_NO_SERV_LIST'), { fatal: true });
          this.serversUpdateTask = undefined;
          return;
        }
      }
      this.loginBox?.applyOptions((options) => {
        options.selectedRegion = this.selectedRegion;
        options.regions = this.serverRegions.getAll();
      });
      this.updateSidebarButtons();
      try {
        await this.serverPings.update(() => this.handleServerPingsUpdate(), cancelToken);
      } finally {
        this.serversUpdateTask = undefined;
      }
      this.handleServerPingsUpdate();
    });
    this.serversUpdateTask.start().catch((error) => {
      if (!(error instanceof OperationCanceledError)) console.error(error);
    });
  }

  handleServerPingsUpdate(): void {
    if (!this.loginBoxApi) return;
    const pings = this.serverPings.pings;
    if (this.selectedRegion && pings.has(this.selectedRegion) && pings.get(this.selectedRegion) === undefined) {
      this.selectedRegion = undefined;
      this.loginBox?.applyOptions((options) => (options.selectedRegion = undefined));
      this.updateSidebarButtons();
    }
    this.loginBox?.refresh();
  }

  submitLoginForm(): void {
    if (!this.isBusy && this.loginBoxApi && this.controller && this.selectedRegion) this.loginBoxApi.submit();
  }

  async login(username: string, password: string, regionId: string): Promise<void> {
    if (/[^\x00-\x7f]/.test(username)) {
      username = encodeWireNickname(username);
    }
    if (!username.match(/^[A-Za-z0-9-_]+$/)) {
      this.handleBadPass();
      return;
    }
    this.serversUpdateTask?.cancel();
    this.serversUpdateTask = undefined;
    const progressTask = new Task<void>(async (cancelToken) => {
      await sleep(1000, cancelToken);
      if (!cancelToken.isCancelled()) this.messageBoxApi.show(this.strings.get('TXT_CONNECTING'), undefined);
    });
    progressTask.start().catch((error) => {
      if (!(error instanceof OperationCanceledError)) console.error(error);
    });
    const region = this.serverRegions.get(regionId);
    this.serverRegions.setSelectedRegion(regionId);
    try {
      await this.wolService.validateGameVersion(region);
    } catch (error) {
      progressTask.cancel();
      this.messageBoxApi.destroy();
      if (error instanceof WolError && error.code === WolError.Code.OutdatedClient) {
        requestOnlineClientUpdate(this.messageBoxApi, this.strings);
        return;
      }
      this.handleWolError(error, this.strings.get('TXT_NO_SERV_LIST'), { fatal: false });
      return;
    }

    let cancelled = false;
    try {
      let messages: Array<{ text: string }> = [];
      if (!this.wolService.isConnected() || !this.wolService.getConnection().getCurrentUser()) {
        messages = await this.wolService.connectAndLogin(
          {
            url: region.wolUrl,
            transports: region.wolTransports,
            user: username,
            pass: password,
          },
          (payload) => {
            const { position, avgWaitSeconds } = payload as WolLoginQueueUpdate;
            progressTask.cancel();
            this.messageBoxApi.show(
              this.strings.get('TS:ServerFull') +
                '\n\n\n' +
                this.strings.get('TS:LoginPositionInQueue', position) +
                '\n' +
                this.strings.get('TS:LoginAvgWaitTime') +
                (avgWaitSeconds > 0 && avgWaitSeconds < 3600
                  ? this.strings.get('TS:LoginAvgWaitTimeMinutes', avgWaitSeconds < 60 ? '<1' : '~' + Math.ceil(avgWaitSeconds / 60))
                  : this.strings.get('TS:LoginAvgWaitTimeUnavail')),
              this.strings.get('GUI:Cancel'),
              () => {
                cancelled = true;
                this.wolService.closeWolConnection();
              },
            );
          },
        );
        this.wladderService.setUrl(region.wladderUrl);
        this.wgameresService.setUrl(region.wgameresUrl);
        this.mapTransferService.setUrl(region.mapTransferUrl);
        lastLoginCredentials = { user: username, pass: password, regionId };
      }
      progressTask.cancel();
      this.messageBoxApi.destroy();
      this.localPrefs.setItem(StorageKey.PreferredServerRegion, regionId);
      const destination = this.params.afterLogin(messages);
      if (destination instanceof MainMenuRoute) {
        this.controller?.goToScreen(destination.screenType as ScreenType, destination.params);
      } else {
        this.rootController.goToScreen(destination.screenType as RootScreenType, destination.params);
      }
    } catch (error) {
      progressTask.cancel();
      this.messageBoxApi.destroy();
      if (cancelled) {
        this.isBusy = false;
        if (this.formRendered) {
          this.updateSidebarButtons();
          this.controller?.showSidebarButtons();
        } else {
          this.initView();
        }
        return;
      }
      if (error instanceof WolError && error.code === WolError.Code.OutdatedClient) {
        requestOnlineClientUpdate(this.messageBoxApi, this.strings);
        return;
      } else if (error instanceof WolError && error.code === WolError.Code.BadLogin) {
        this.wolService.closeWolConnection();
        this.handleBadPass();
      } else if (error instanceof WolError && error.code === WolError.Code.BannedFromServer) {
        this.wolService.closeWolConnection();
        this.handleLoginError(error.reason ?? 'This account is banned');
      } else if (error instanceof WolError && error.code === WolError.Code.ServerFull) {
        this.handleLoginError(this.strings.get('TS:ServerFull'));
      } else {
        this.handleWolError(error, this.strings.get('TS:ConnectFailed'), { fatal: false, netError: true });
      }
    }
  }

  private handleBadPass(): void {
    this.handleLoginError(this.strings.get('TXT_BADPASS'));
  }

  private handleLoginError(message: string): void {
    this.messageBoxApi.show(
      React.createElement(
        React.Fragment,
        undefined,
        ReactFormat.formatMultiline(message, (line) => ReactFormat.formatUrls(line)),
      ),
      this.strings.get('GUI:Ok'),
      () => {
      this.isBusy = false;
      if (this.formRendered) {
        this.updateSidebarButtons();
        this.controller!.showSidebarButtons();
      } else {
        this.initView();
      }
    });
  }

  private handleWolError(error: unknown, message: string, { fatal, netError }: { fatal: boolean; netError?: boolean }): void {
    this.errorHandler.handle(error, message, () => {
      this.isBusy = false;
      this.serversUpdateTask?.cancel();
      this.serversUpdateTask = undefined;
      this.wolService.closeWolConnection();
      if (fatal) this.controller?.goToScreen(ScreenType.Home);
      else if (this.formRendered) {
        this.updateSidebarButtons();
        this.controller?.showSidebarButtons();
      } else {
        if (netError) this.needsServerListRefresh = true;
        this.initView(netError);
      }
    });
  }

  async onLeave(): Promise<void> {
    this.loginBoxApi = null;
    this.loginBox = undefined;
    this.formRendered = false;
    this.serversUpdateTask?.cancel();
    this.serversUpdateTask = undefined;
    if (!this.isBusy) await this.controller!.hideSidebarButtons();
    this.isBusy = false;
  }
}
