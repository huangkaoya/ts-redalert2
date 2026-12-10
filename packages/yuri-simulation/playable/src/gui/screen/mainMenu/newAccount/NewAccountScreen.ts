import { Task } from '@puzzl/core/lib/async/Task';
import * as React from 'react';
import { ErrorHandler, type ErrorMessageBoxApi } from '../../../../ErrorHandler';
import { LocalPrefs, StorageKey } from '../../../../LocalPrefs';
import { HttpRequest } from '../../../../network/HttpRequest';
import { ServerRegions } from '../../../../network/ServerRegions';
import { sleep } from '../../../../util/time';
import { ReactFormat } from '../../../ReactFormat';
import { HtmlViewComponent } from '../../../jsx/HtmlView';
import { jsx } from '../../../jsx/jsx';
import { MainMenuScreen } from '../MainMenuScreen';
import type { LoginSuccessHandler, MainMenuJsxRenderer, MainMenuScreenController, MainMenuStrings } from '../MainMenuScreenTypes';
import { ScreenType } from '../ScreenType';
import { NewAccountBox, type NewAccountBoxApi, type NewAccountSubmission } from './NewAccountBox';

interface NewAccountMessageBoxApi extends Omit<ErrorMessageBoxApi, 'show'> {
  show(message: React.ReactNode, buttonLabel?: string, onClose?: () => void): void;
  destroy(): void;
}

interface NewAccountRegistrationResponse {
  error?: string;
}

export interface NewAccountScreenParams {
  afterLogin: LoginSuccessHandler;
  regionId?: string;
}

export class NewAccountScreen extends MainMenuScreen<MainMenuScreenController> {
  title: string;
  private isBusy: boolean | undefined;
  private newAccountBox: NewAccountBoxApi | null | undefined;

  constructor(
    private readonly appLocale: string,
    private readonly strings: MainMenuStrings,
    private readonly jsxRenderer: MainMenuJsxRenderer,
    private readonly messageBoxApi: NewAccountMessageBoxApi,
    private readonly serverRegions: ServerRegions,
    private readonly errorHandler: InstanceType<typeof ErrorHandler>,
    private readonly localPrefs: InstanceType<typeof LocalPrefs>,
  ) {
    super();
    this.title = this.strings.get('GUI:NewAccount');
  }

  private readonly handleSubmit = async (submission: NewAccountSubmission, afterLogin: LoginSuccessHandler): Promise<void> => {
    if (!this.isBusy && this.controller) {
      this.isBusy = true;
      await this.controller.hideSidebarButtons();
      const { user, pass, passMatch, regionId } = submission;
      const username = user.trim();
      if (!passMatch) {
        this.handleValidationError(this.strings.get('TXT_PASSWORD_VERIFY'));
      } else if (/^[A-Za-z0-9_-]+$/.test(username) && username.length >= 2 && username.length <= 15) {
        await this.createAccount(username, pass, regionId, afterLogin);
      } else {
        this.handleValidationError(this.strings.get('TS:BadNickname'));
      }
    }
  };

  async onEnter(params: NewAccountScreenParams): Promise<void> {
    this.controller!.toggleMainVideo(false);
    this.isBusy = false;
    const regionId = params.regionId ?? this.localPrefs.getItem(StorageKey.PreferredServerRegion);
    const region = regionId && this.serverRegions.isAvailable(regionId) ? this.serverRegions.get(regionId) : this.serverRegions.getFirstAvailable();
    if (!region) {
      this.handleWolError('No servers available', this.strings.get('gui:noserversavailable'), { fatal: true });
      return;
    }

    this.controller!.setSidebarButtons([
      {
        label: this.strings.get('GUI:Ok'),
        onClick: () => this.submitForm(),
      },
      {
        label: this.strings.get('GUI:Back'),
        isBottom: true,
        onClick: () => {
          this.controller?.goToScreen(ScreenType.Login, { afterLogin: params.afterLogin });
        },
      },
    ]);
    this.controller!.showSidebarButtons();
    const [mainComponent] = this.jsxRenderer.render(
      jsx(HtmlViewComponent, {
        width: '100%',
        height: '100%',
        component: NewAccountBox,
        props: {
          ref: (api: NewAccountBoxApi | null) => (this.newAccountBox = api),
          strings: this.strings,
          regions: this.serverRegions.getAll(),
          initialRegion: region,
          onRegionChange: (selectedRegionId: string) => {
            this.localPrefs.setItem(StorageKey.PreferredServerRegion, selectedRegionId);
          },
          onSubmit: (submission: NewAccountSubmission) => this.handleSubmit(submission, params.afterLogin),
        },
      }),
    );
    this.controller!.setMainComponent(mainComponent);
  }

  submitForm(): void {
    if (!this.isBusy && this.controller) this.newAccountBox?.submit();
  }

  private async createAccount(
    username: string,
    password: string,
    regionId: string,
    afterLogin: LoginSuccessHandler,
  ): Promise<void> {
    const region = this.serverRegions.get(regionId);
    this.serverRegions.setSelectedRegion(regionId);
    const progressTask = new Task<void>(async (cancellation) => {
      await sleep(1000);
      if (!cancellation.isCancelled()) this.messageBoxApi.show(this.strings.get('TXT_CONNECTING'));
    });
    progressTask.start();
    try {
      const payload = {
        locale: this.appLocale,
        user: username,
        pass: password,
      };
      const response = (await new HttpRequest().fetchJson(region.apiRegUrl, undefined, {
        method: 'POST',
        body: JSON.stringify(payload),
      })) as NewAccountRegistrationResponse;
      progressTask.cancel();
      this.messageBoxApi.destroy();
      if (response.error) {
        this.handleValidationError(response.error);
        return;
      }
      this.controller?.goToScreen(ScreenType.Login, {
        useCredentials: {
          regionId: region.id,
          user: username,
          pass: password,
        },
        afterLogin,
      });
    } catch (error) {
      progressTask.cancel();
      this.messageBoxApi.destroy();
      this.handleWolError(error, this.strings.get('TS:ConnectFailed'), { fatal: false });
    }
  }

  private handleValidationError(message: string): void {
    this.messageBoxApi.show(
      React.createElement(
        React.Fragment,
        undefined,
        ReactFormat.formatMultiline(message, (line) => ReactFormat.formatUrls(line)),
      ),
      this.strings.get('GUI:Ok'),
      () => {
      this.isBusy = false;
      this.controller?.showSidebarButtons();
    });
  }

  private handleWolError(error: unknown, message: string, { fatal }: { fatal: boolean }): void {
    this.errorHandler.handle(error, message, () => {
      this.isBusy = false;
      if (this.controller) {
        if (fatal) this.controller.goToScreen(ScreenType.Home);
        else this.controller.showSidebarButtons();
      }
    });
  }

  async onLeave(): Promise<void> {
    this.newAccountBox = undefined;
    if (!this.isBusy && this.controller) await this.controller.hideSidebarButtons();
    this.isBusy = false;
  }
}
