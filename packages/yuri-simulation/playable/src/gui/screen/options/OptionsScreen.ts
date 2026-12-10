import { StorageKey } from '../../../LocalPrefs';
import { HtmlViewComponent } from '../../jsx/HtmlView';
import { jsx } from '../../jsx/jsx';
import { GameMenuController } from '../game/gameMenu/GameMenuController';
import { ScreenType as GameMenuScreenType } from '../game/gameMenu/ScreenType';
import { MainMenuController } from '../mainMenu/MainMenuController';
import { ScreenType as MainMenuScreenType } from '../mainMenu/ScreenType';
import { GeneralOpts } from './component/GeneralOpts';
import type { OptionsJsxRenderer, OptionsScreenController, SidebarButton } from './OptionsScreenTypes';

export interface OptionsSerializable {
  serialize(): string;
}

export interface OptionsLocalPrefs {
  getItem?(key: string): string | undefined;
  setItem(key: string, value: string): boolean;
}

export interface OptionsMainMenuController extends OptionsScreenController {
  pushScreen(screen: MainMenuScreenType, params?: unknown): Promise<void>;
  toggleMainVideo(visible: boolean): void;
}

export interface OptionsGameMenuController extends OptionsScreenController {
  pushScreen(screen: GameMenuScreenType, params?: unknown): Promise<void>;
}

type OptionsController = OptionsMainMenuController | OptionsGameMenuController;

function isMainMenuOptionsController(
  controller: OptionsController | undefined,
): controller is OptionsMainMenuController {
  return !!controller && controller instanceof MainMenuController;
}

function isGameMenuOptionsController(
  controller: OptionsController | undefined,
): controller is OptionsGameMenuController {
  return !!controller && controller instanceof GameMenuController;
}

let __export_OptionsScreen: typeof h;
class h {
  strings: StringLookup;
  jsxRenderer: OptionsJsxRenderer;
  options: OptionsSerializable;
  localPrefs: OptionsLocalPrefs;
  fullScreen: unknown;
  inGame: boolean;
  storageOptsEnabled: boolean;
  title: string;
  controller: OptionsController | undefined;
  initialOptionsStr: string | undefined;

  constructor(
    strings: StringLookup,
    jsxRenderer: OptionsJsxRenderer,
    options: OptionsSerializable,
    localPrefs: OptionsLocalPrefs,
    fullScreen: unknown,
    inGame: boolean,
    storageOptsEnabled: boolean,
  ) {
    ((this.strings = strings),
      (this.jsxRenderer = jsxRenderer),
      (this.options = options),
      (this.localPrefs = localPrefs),
      (this.fullScreen = fullScreen),
      (this.inGame = inGame),
      (this.storageOptsEnabled = storageOptsEnabled),
      (this.title = this.strings.get('GUI:Options')));
  }

  setController(controller: OptionsController): void {
    this.controller = controller;
  }

  onEnter(): void {
    this.initialOptionsStr = this.options.serialize();
    if (isMainMenuOptionsController(this.controller)) this.controller.toggleMainVideo(false);
    const controller = this.controller!;
    const buttons: SidebarButton[] = [
      {
        label: this.strings.get('GUI:Sound'),
        onClick: () => {
          isGameMenuOptionsController(controller)
            ? controller.pushScreen(GameMenuScreenType.OptionsSound)
            : (controller as OptionsMainMenuController).pushScreen(MainMenuScreenType.OptionsSound);
        },
      },
      {
        label: this.strings.get('GUI:Keyboard'),
        onClick: () => {
          isGameMenuOptionsController(controller)
            ? controller.pushScreen(GameMenuScreenType.OptionsKeyboard)
            : (controller as OptionsMainMenuController).pushScreen(MainMenuScreenType.OptionsKeyboard);
        },
      },
      ...(isMainMenuOptionsController(controller) && this.storageOptsEnabled
        ? [
            {
              label: this.strings.get('GUI:Storage'),
              onClick: () => {
                controller.pushScreen(MainMenuScreenType.OptionsStorage, {});
              },
            },
          ]
        : []),
      {
        label: this.strings.get('GUI:Back'),
        isBottom: true,
        onClick: () => {
          this.controller?.leaveCurrentScreen();
        },
      },
    ];
    (controller.setSidebarButtons(buttons), controller.showSidebarButtons());
    const [component] = this.jsxRenderer.render(
      jsx(HtmlViewComponent, {
        width: '100%',
        height: '100%',
        component: GeneralOpts,
        props: {
          options: this.options,
          fullScreen: this.fullScreen,
          strings: this.strings,
          inGame: this.inGame,
          localPrefs: this.localPrefs,
        },
      }),
    );
    controller.setMainComponent(component);
  }

  async onLeave(): Promise<void> {
    const options = this.options.serialize();
    if (options !== this.initialOptionsStr) {
      this.localPrefs.setItem(StorageKey.Options, options);
    }
    await this.controller!.hideSidebarButtons();
  }

  async onStack(): Promise<void> {
    await this.onLeave();
  }

  onUnstack(): void {
    this.onEnter();
  }
}
__export_OptionsScreen = h;
export { __export_OptionsScreen as OptionsScreen };
