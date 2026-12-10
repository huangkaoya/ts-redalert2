import { Task } from "@puzzl/core/lib/async/Task";
import { OperationCanceledError } from "@puzzl/core/lib/async/cancellation";
import * as ResourceConfigsModule from "../../../engine/resourceConfigs";
import type { CdnResourceLoader } from "../../../engine/gameRes/CdnResourceLoader";
import type { ScreenRoute } from "../ScreenRoute";
import { CompositeDisposable } from "../../../util/disposable/CompositeDisposable";
import { sleep } from "@puzzl/core/lib/async/sleep";
import { HtmlViewComponent } from "../../jsx/HtmlView";
import { jsx } from "../../jsx/jsx";
import { RootScreen } from "../RootScreen";
import { MainMenu } from "./component/MainMenu";
import {
  PrefetchProgress,
  type PrefetchProgressProps,
} from "./component/PrefetchProgress";
import { MainMenuController } from "./MainMenuController";
import { ScreenType } from "./ScreenType";
import type {
  MainMenuJsxRenderer,
  MainMenuStrings,
} from "./MainMenuScreenTypes";
import type { Sentry } from "../../../util/Sentry";
import type { BoxedVar } from "../../../util/BoxedVar";
import type { AuthorizeSinglePlayer } from '../SinglePlayerAccessGuard';

interface MainMenuMemoryOptions {
  readonly memoryCompression: Pick<BoxedVar<boolean>, 'value' | 'onChange'>;
}

interface MainMenuRootView {
  destroy(): void;
  setViewport(viewport: ScreenRect): void;
}

interface MainMenuRootController {
  addScreen(screen: ScreenType, implementation: unknown): void;
  destroy(): void;
  goToScreen(screen: ScreenType, params?: unknown): void;
  goToScreenBlocking(screen: number, params?: unknown): Promise<void>;
  leaveCurrentScreen(): Promise<void>;
  onScreenChange: {
    subscribe(listener: (screen: ScreenType | undefined) => void): void;
  };
  rerenderCurrentScreen(): void;
  toggleMainVideo(visible: boolean): void;
}

interface MainMenuUiScene {
  menuViewport: ScreenRect;
  viewport: ScreenRect;
  add(object: unknown): void;
  remove(object: unknown): void;
}

interface PrefetchView {
  getElement():
    | {
        applyOptions(callback: (props: PrefetchProgressProps) => void): void;
      }
    | undefined;
}

interface PrefetchElement {
  destroy(): void;
  getHtmlContainer():
    | {
        setSize(width: number, height: number): void;
      }
    | undefined;
}

interface MainMenuRootResourceConfig {
  isCdn(): boolean;
}

type MainMenuRootCdnLoader = Pick<CdnResourceLoader, "loadResources">;

type MainMenuRootSentry = Pick<Sentry, "addBreadcrumb" | "setActiveScreen">;

interface MainMenuRootParams {
  route?: ScreenRoute<ScreenType, unknown>;
}

/** Unique ctor bridge for main-menu wiring (same pattern as WorldInteractionFactory). */
function constructMainMenuRoot<T>(
  Ctor: new (...args: any[]) => T,
  ...args: any[]
): T {
  return new Ctor(...args);
}

const getResourcesForPrefetch = (): Parameters<CdnResourceLoader["loadResources"]>[0] =>
  ResourceConfigsModule.resourcesForPrefetch as Parameters<CdnResourceLoader["loadResources"]>[0];

export class MainMenuRootScreen extends RootScreen<MainMenuRootController> {
  private readonly disposables = new CompositeDisposable();
  private prefetched = false;
  private mainMenu: MainMenuRootView | undefined;
  mainMenuCtrl: MainMenuRootController | undefined;
  private prefetchProgressEl: PrefetchElement | undefined;
  private prefetchProgressView: PrefetchView | undefined;

  constructor(
    private readonly subScreens: ReadonlyMap<ScreenType, unknown>,
    private readonly uiScene: MainMenuUiScene,
    private readonly gameResConfig: MainMenuRootResourceConfig,
    private readonly strings: MainMenuStrings,
    private readonly images: unknown,
    private readonly jsxRenderer: MainMenuJsxRenderer,
    private readonly videoSrc: string | Blob | undefined,
    private readonly cdnResourceLoader: MainMenuRootCdnLoader,
    private readonly sound: unknown,
    private readonly music: unknown,
    private readonly sentry: MainMenuRootSentry | undefined,
    private readonly generalOptions?: MainMenuMemoryOptions,
    private readonly authorizeSinglePlayer?: AuthorizeSinglePlayer,
    private readonly resourcesToPrefetch = getResourcesForPrefetch(),
    private readonly defaultRoute?: MainMenuRootParams['route'],
  ) {
    super();
  }

  private createView(): void {
    this.mainMenu = constructMainMenuRoot(
      MainMenu,
      this.uiScene.menuViewport,
      this.images,
      this.jsxRenderer,
      this.videoSrc,
    ) as MainMenuRootView;
    if (!this.prefetched && this.resourcesToPrefetch.length && this.gameResConfig.isCdn() && !this.generalOptions?.memoryCompression.value) {
      const [element] = this.jsxRenderer.render(
        jsx(HtmlViewComponent, {
          component: PrefetchProgress,
          ref: (view: unknown) => {
            this.prefetchProgressView = view as PrefetchView;
          },
          props: {
            progress: 0,
            statusText: this.strings.get("TS:Preloading"),
            strings: this.strings,
          },
        }),
      );
      this.prefetchProgressEl = element as PrefetchElement;
      this.prefetched = true;
      this.updatePrefetchProgressViewport();
    }
  }

  private createViewAndController(): MainMenuRootController {
    this.createView();
    const controller = (this.mainMenuCtrl = constructMainMenuRoot(
      MainMenuController,
      this.mainMenu!,
      this.sound,
      this.music,
      this.authorizeSinglePlayer,
    ) as MainMenuRootController);
    controller.onScreenChange.subscribe((screen) => {
      this.sentry?.addBreadcrumb({
        category: "ui",
        message:
          screen !== undefined
            ? "Navigated to screen " + ScreenType[screen]
            : "Navigated to previous screen",
        level: "info",
      });
      this.sentry?.setActiveScreen(
        screen !== undefined
          ? "MainMenu:" + ScreenType[screen]
          : "MainMenu:<none>",
        "main-menu",
      );
    });
    return controller;
  }

  onViewportChange(): void {
    this.mainMenu!.setViewport(this.uiScene.menuViewport);
    this.mainMenuCtrl?.rerenderCurrentScreen();
    this.updatePrefetchProgressViewport();
  }

  onEnter(params?: MainMenuRootParams): void {
    const controller = this.createViewAndController();
    for (const [screen, implementation] of this.subScreens)
      controller.addScreen(screen, implementation);
    this.uiScene.add(this.mainMenu!);
    setTimeout(() => {
      const route = params?.route ?? this.defaultRoute;
      controller.goToScreen(route?.screenType ?? ScreenType.Home, route?.params);
    });
    if (this.prefetchProgressEl && !this.generalOptions?.memoryCompression.value) {
      let finished = false;
      let task: Task<void> | undefined = new Task<void>(
        async (cancellation) => {
          await sleep(5000, cancellation);
          if (this.generalOptions?.memoryCompression.value) return;
          sleep(15000, cancellation)
            .then(() => {
              if (!finished) this.uiScene.add(this.prefetchProgressEl!);
            })
            .catch((error) => {
              if (!(error instanceof OperationCanceledError)) throw error;
            });
          await this.cdnResourceLoader.loadResources(
            this.resourcesToPrefetch,
            cancellation,
            (progress) => {
              this.prefetchProgressView
                ?.getElement()
                ?.applyOptions((props) => (props.progress = progress));
            },
            (downloading) => {
              this.prefetchProgressView
                ?.getElement()
                ?.applyOptions((props) => (props.downloading = downloading));
            },
          );
          finished = true;
          this.uiScene.remove(this.prefetchProgressEl!);
        },
      );
      const onMemoryCompressionChange = (enabled: boolean): void => {
        if (enabled) task?.cancel();
      };
      this.generalOptions?.memoryCompression.onChange.subscribe(onMemoryCompressionChange);
      this.disposables.add(() => this.generalOptions?.memoryCompression.onChange.unsubscribe(onMemoryCompressionChange));
      task
        .start()
        .catch((error) => {
          if (this.prefetchProgressEl)
            this.uiScene.remove(this.prefetchProgressEl);
          finished = true;
          if (!(error instanceof OperationCanceledError)) console.error(error);
        })
        .then(() => (task = undefined));
      this.disposables.add(() => {
        task?.cancel();
        this.prefetchProgressEl!.destroy();
        this.prefetchProgressEl = undefined;
        this.prefetchProgressView = undefined;
      });
    }
  }

  private updatePrefetchProgressViewport(): void {
    this.prefetchProgressEl
      ?.getHtmlContainer()
      ?.setSize(this.uiScene.viewport.width, 0);
  }

  async onLeave(): Promise<void> {
    if (this.mainMenuCtrl) {
      this.mainMenuCtrl.toggleMainVideo(false);
      await this.mainMenuCtrl.leaveCurrentScreen();
      this.mainMenuCtrl.destroy();
      this.mainMenuCtrl = undefined;
    }
    this.uiScene.remove(this.mainMenu!);
    this.mainMenu!.destroy();
    this.mainMenu = undefined;
    this.disposables.dispose();
  }
}
