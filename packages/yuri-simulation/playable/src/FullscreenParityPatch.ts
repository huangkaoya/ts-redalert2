import { Application as ApplicationExport } from './Application';
import { GameScreen as GameScreenExport } from './gui/screen/game/GameScreen';
import { ReplayScreen as ReplayScreenExport } from './gui/screen/replay/ReplayScreen';
import { OptionsScreen as OptionsScreenExport } from './gui/screen/options/OptionsScreen';
import { MainMenuRootScreen as MainMenuRootScreenExport } from './gui/screen/mainMenu/MainMenuRootScreen';

const APP_PATCH_FLAG = '__ra2webFullscreenParityAppPatched';
const GAME_PATCH_FLAG = '__ra2webFullscreenParityGamePatched';
const REPLAY_PATCH_FLAG = '__ra2webFullscreenParityReplayPatched';
const OPTIONS_PATCH_FLAG = '__ra2webFullscreenParityOptionsPatched';
const MENU_PATCH_FLAG = '__ra2webFullscreenParityMenuPatched';

type FullscreenEvent = Event & { detail?: { mode?: unknown } };
type ViewportClampMode = 'menu' | 'game-menu' | 'dynamic';
type ScreenChangeEvent = { subscribe(listener: () => void): void; unsubscribe(listener: () => void): void };
type FullScreenState = { isFullScreen?(): boolean; onChange?: { subscribe(listener: () => void): void; unsubscribe(listener: () => void): void } };
interface PortraitViewportMeta {
  element: HTMLMetaElement;
  originalContent: string;
  portraitContent: string;
  active: boolean;
}
const portraitViewportMetas = new WeakMap<FullscreenApplication, PortraitViewportMeta>();

interface FullscreenApplication {
  _mobileViewportResyncViewport?: VisualViewport;
  _onFullScreenResyncHandler?: () => void;
  _onMobileViewportResyncHandler?: () => void;
  _onScreenChangeHandler?: () => void;
  _onViewportClampModeEvent?: (event: Event) => void;
  _screenChangeRootController?: { onScreenChange?: ScreenChangeEvent };
  _viewportResyncTimers?: ReturnType<typeof setTimeout>[];
  applyStageScale(width: number, height: number): void;
  config?: { viewport?: { height: number; width: number } };
  destroy(...args: unknown[]): Promise<unknown>;
  fullScreen?: FullScreenState;
  initGui(...args: unknown[]): Promise<{ getRootController?(): { onScreenChange?: ScreenChangeEvent } | undefined }>;
  main(...args: unknown[]): Promise<unknown>;
  outerRootEl?: HTMLElement;
  requestViewportResync(): void;
  rootEl?: HTMLElement;
  runtimeVars?: { fullScreenZoomOut?: { value?: number } };
  setViewportSize?(width: number, height: number): void;
  splashScreen?: { setSize(width: number, height: number): void };
  stageEl?: HTMLElement;
  updateViewportSize(isFullScreen: boolean): void;
  viewport: { value: { width: number; height: number } };
  viewportClampMode?: ViewportClampMode;
}

interface FullscreenGameScreen {
  onEnter(...args: unknown[]): Promise<unknown>;
  onGameStart(...args: unknown[]): unknown;
}
interface FullscreenReplayScreen {
  onEnter(...args: unknown[]): Promise<unknown>;
  onGameStart(...args: unknown[]): unknown;
}
interface FullscreenOptionsScreen {
  inGame: boolean;
  onEnter(...args: unknown[]): unknown;
  onLeave(...args: unknown[]): Promise<unknown>;
}
interface FullscreenMenuScreen {
  mainMenu?: unknown;
  onViewportChange?(...args: unknown[]): unknown;
  updatePrefetchProgressViewport?(): void;
}

type PrototypeConstructor<Instance> = { prototype: Instance };
// Untyped `let` exports take a single assert; typed class export needs never (private fields).
const ApplicationClass = ApplicationExport as PrototypeConstructor<FullscreenApplication>;
const GameScreenClass = GameScreenExport as PrototypeConstructor<FullscreenGameScreen>;
const ReplayScreenClass = ReplayScreenExport as PrototypeConstructor<FullscreenReplayScreen>;
const OptionsScreenClass = OptionsScreenExport as PrototypeConstructor<FullscreenOptionsScreen>;
const MainMenuRootScreenClass =
  MainMenuRootScreenExport as never as PrototypeConstructor<FullscreenMenuScreen>;

function isMobileLikeDevice(): boolean {
  try {
    return (
      !!window.matchMedia?.('(pointer: coarse)')?.matches ||
      (navigator.maxTouchPoints ?? 0) > 0 ||
      'ontouchstart' in window
    );
  } catch (_error) {
    return false;
  }
}

function dispatchViewportClampMode(mode: ViewportClampMode): void {
  if (!isMobileLikeDevice()) {
    return;
  }
  try {
    window.dispatchEvent(
      new CustomEvent('ra2web:viewportClampMode', {
        detail: { mode },
      }),
    );
  } catch (_error) {}
}

function toClampMode(value: unknown): ViewportClampMode | undefined {
  return value === 'menu' || value === 'game-menu' || value === 'dynamic' ? value : void 0;
}

function restorePortraitViewportMeta(application: FullscreenApplication): void {
  const state = portraitViewportMetas.get(application);
  if (!state?.active) return;
  state.active = false;
  if (state.element.content !== state.originalContent) state.element.content = state.originalContent;
}

function syncPortraitViewportMeta(application: FullscreenApplication): void {
  const inBattle = application.viewportClampMode === 'dynamic' || application.viewportClampMode === 'game-menu';
  if (!inBattle || window.innerHeight <= window.innerWidth) {
    restorePortraitViewportMeta(application);
    return;
  }
  let state = portraitViewportMetas.get(application);
  if (!state) {
    const element = document.querySelector<HTMLMetaElement>('meta[name="viewport"]');
    if (!element) throw new Error('Portrait battlefield requires the application viewport meta element');
    const originalContent = element.content;
    const initialScale = /(^|[,;]\s*)initial-scale\s*=\s*[^,;]+/i;
    if (!initialScale.test(originalContent)) throw new Error('Application viewport meta must declare its initial scale');
    state = { element, originalContent, portraitContent: originalContent.replace(initialScale, '$1initial-scale=1'), active: false };
    portraitViewportMetas.set(application, state);
  }
  if (state.active) return;
  // Mark the transition before the write: changing the meta can dispatch resize.
  state.active = true;
  if (state.element.content !== state.portraitContent) state.element.content = state.portraitContent;
}

function clearViewportResyncTimers(application: FullscreenApplication): void {
  try {
    application._viewportResyncTimers?.forEach((timerId) => clearTimeout(timerId));
  } catch (_error) {}
  application._viewportResyncTimers = [];
}

function detachScreenChangeHandler(application: FullscreenApplication): void {
  try {
    if (
      application._onScreenChangeHandler &&
      application._screenChangeRootController?.onScreenChange?.unsubscribe
    ) {
      application._screenChangeRootController.onScreenChange.unsubscribe(application._onScreenChangeHandler);
    }
  } catch (error) {
    console.warn('Failed to detach onScreenChange handler', error);
  } finally {
    application._onScreenChangeHandler = void 0;
    application._screenChangeRootController = void 0;
  }
}

function detachMobileViewportResyncHandlers(application: FullscreenApplication): void {
  try {
    if (application._onMobileViewportResyncHandler) {
      window.removeEventListener('orientationchange', application._onMobileViewportResyncHandler);
      window.removeEventListener('resize', application._onMobileViewportResyncHandler);
      application._mobileViewportResyncViewport?.removeEventListener?.(
        'resize',
        application._onMobileViewportResyncHandler,
      );
      application._mobileViewportResyncViewport?.removeEventListener?.(
        'scroll',
        application._onMobileViewportResyncHandler,
      );
    }
  } catch (error) {
    console.warn('Failed to detach mobile viewport resync handlers', error);
  } finally {
    application._onMobileViewportResyncHandler = void 0;
    application._mobileViewportResyncViewport = void 0;
  }
}

function ensureStage(application: FullscreenApplication): void {
  if (application.stageEl) {
    return;
  }

  const root = document.getElementById('ra2web-root') as HTMLElement | null;
  if (!root) {
    return;
  }

  application.outerRootEl = root;

  let stage = root.querySelector<HTMLElement>('#ra2web-stage');
  if (!stage) {
    stage = document.createElement('div');
    stage.setAttribute('id', 'ra2web-stage');
    root.appendChild(stage);
  }

  stage.style.position = 'fixed';
  stage.style.left = '50%';
  stage.style.top = '50%';
  stage.style.transformOrigin = '0 0';
  stage.style.overflow = 'hidden';
  stage.style.transform = 'scale(1) translate(-50%, -50%)';

  application.stageEl = stage;

  let internalRootEl = stage;
  try {
    Object.defineProperty(application, 'rootEl', {
      configurable: true,
      enumerable: true,
      get: function () {
        return internalRootEl;
      },
      set: function (value) {
        internalRootEl = value === root ? stage : value;
      },
    });
    application.rootEl = stage;
  } catch (_error) {
    application.rootEl = stage;
  }
}

if (ApplicationClass && !(ApplicationClass.prototype as FullscreenApplication & Record<string, boolean>)[APP_PATCH_FLAG]) {
  const originalMain = ApplicationClass.prototype.main;
  const originalInitGui = ApplicationClass.prototype.initGui;
  const originalDestroy = ApplicationClass.prototype.destroy;
  const originalUpdateViewportSize = ApplicationClass.prototype.updateViewportSize;

  ApplicationClass.prototype.requestViewportResync = function (this: FullscreenApplication): void {
    if (!isMobileLikeDevice()) {
      return;
    }
    clearViewportResyncTimers(this);
    try {
      this._viewportResyncTimers!.push(
        setTimeout(() => this.updateViewportSize(this.fullScreen?.isFullScreen?.() ?? false), 60),
      );
      this._viewportResyncTimers!.push(
        setTimeout(() => this.updateViewportSize(this.fullScreen?.isFullScreen?.() ?? false), 220),
      );
    } catch (_error) {}
  };

  ApplicationClass.prototype.applyStageScale = function (this: FullscreenApplication, width: number, height: number): void {
    if (!isMobileLikeDevice() || !this.stageEl) {
      return;
    }

    let viewportWidth = window.innerWidth;
    let viewportHeight = window.innerHeight;
    if (!(viewportWidth > 0 && viewportHeight > 0 && width > 0 && height > 0)) {
      return;
    }

    let scale = Math.min(viewportWidth / width, viewportHeight / height, 1);
    scale = Math.max(0.1, scale);

    this.stageEl.style.width = width + 'px';
    this.stageEl.style.height = height + 'px';
    this.stageEl.style.transform = 'scale(' + scale + ') translate(-50%, -50%)';
  };

  ApplicationClass.prototype.updateViewportSize = function (this: FullscreenApplication, isFullScreen: boolean): void {
    if (!isMobileLikeDevice() || !this.config?.viewport || !this.setViewportSize) {
      return originalUpdateViewportSize.call(this, isFullScreen);
    }

    // The legacy initial scale shrinks CSS touch targets on real mobile browsers.
    // Apply the battle-only scale before reading the layout viewport dimensions.
    syncPortraitViewportMeta(this);

    if (!this.stageEl) {
      ensureStage(this);
    }

    let width;
    let height;

    if (isFullScreen) {
      width = window.innerWidth;
      height = window.innerHeight;
    } else {
      width = Math.min(window.innerWidth, this.config.viewport.width);
      height = Math.min(window.innerHeight, this.config.viewport.height);
    }

    width = Number(width) || 0;
    height = Number(height) || 0;
    width = Math.max(2, width - (width % 2));
    height = Math.max(2, height - (height % 2));

    const portrait = window.innerHeight > window.innerWidth;
    const portraitGameMenu = this.viewportClampMode === 'game-menu' && portrait;
    if (this.viewportClampMode === 'menu' || (this.viewportClampMode === 'game-menu' && !portraitGameMenu)) {
      width = Math.max(800, width);
      height = Math.max(600, height);
    } else if (isFullScreen && !portraitGameMenu) {
      let zoomOut = Number(this.runtimeVars?.fullScreenZoomOut?.value ?? 1);
      zoomOut = Number.isFinite(zoomOut) ? zoomOut : 1;
      zoomOut = Math.max(1, Math.min(2, zoomOut));
      width = Math.floor(width * zoomOut);
      height = Math.floor(height * zoomOut);
      width -= width % 2;
      height -= height % 2;
    }

    this.applyStageScale(width, height);
    // Delayed mobile resyncs must not replace a portrait menu button while it
    // is being touched. The viewport BoxedVar compares object identity, so
    // setting equal dimensions would still destroy and rebuild the HUD.
    if (!portrait || this.viewport.value.width !== width || this.viewport.value.height !== height) {
      this.setViewportSize(width, height);
    }
    this.splashScreen?.setSize(width, height);
  };

  ApplicationClass.prototype.main = async function (
    this: FullscreenApplication,
    ...args: unknown[]
  ): Promise<unknown> {
    this.viewportClampMode = 'menu';
    this._viewportResyncTimers = [];

    if (isMobileLikeDevice()) {
      ensureStage(this);
    }

    const result = await originalMain.apply(this, args);
    if (!isMobileLikeDevice()) {
      return result;
    }

    if (!this._onViewportClampModeEvent) {
      this._onViewportClampModeEvent = (event: Event) => {
        if (!isMobileLikeDevice()) {
          return;
        }

        const mode = toClampMode((event as FullscreenEvent).detail?.mode);
        if (!mode || mode === this.viewportClampMode) {
          return;
        }

        this.viewportClampMode = mode;
        this.updateViewportSize(this.fullScreen?.isFullScreen?.() ?? false);
        this.requestViewportResync();
      };
      window.addEventListener('ra2web:viewportClampMode', this._onViewportClampModeEvent);
    }

    if (!this._onFullScreenResyncHandler && this.fullScreen?.onChange?.subscribe) {
      this._onFullScreenResyncHandler = () => {
        if (!isMobileLikeDevice()) {
          return;
        }
        this.requestViewportResync();
      };
      this.fullScreen.onChange.subscribe(this._onFullScreenResyncHandler);
    }

    if (!this._onMobileViewportResyncHandler) {
      this._onMobileViewportResyncHandler = () => {
        if (!isMobileLikeDevice()) {
          return;
        }
        this.updateViewportSize(this.fullScreen?.isFullScreen?.() ?? false);
        this.requestViewportResync();
      };
      window.addEventListener('orientationchange', this._onMobileViewportResyncHandler);
      window.addEventListener('resize', this._onMobileViewportResyncHandler);
      const visualViewport = window.visualViewport;
      if (visualViewport?.addEventListener) {
        visualViewport.addEventListener('resize', this._onMobileViewportResyncHandler);
        visualViewport.addEventListener('scroll', this._onMobileViewportResyncHandler);
        this._mobileViewportResyncViewport = visualViewport;
      }
    }

    this.updateViewportSize(this.fullScreen?.isFullScreen?.() ?? false);
    return result;
  };

  ApplicationClass.prototype.initGui = async function (
    this: FullscreenApplication,
    ...args: unknown[]
  ): Promise<{ getRootController?(): { onScreenChange?: ScreenChangeEvent } | undefined }> {
    const gui = await originalInitGui.apply(this, args);

    detachScreenChangeHandler(this);
    if (!isMobileLikeDevice()) {
      return gui;
    }

    try {
      const rootController = gui?.getRootController?.();
      if (rootController?.onScreenChange?.subscribe) {
        const onScreenChange = () => {
          if (!isMobileLikeDevice()) {
            return;
          }
          this.viewportClampMode = 'menu';
          this.updateViewportSize(this.fullScreen?.isFullScreen?.() ?? false);
        };
        rootController.onScreenChange.subscribe(onScreenChange);
        this._onScreenChangeHandler = onScreenChange;
        this._screenChangeRootController = rootController;
      }
    } catch (error) {
      console.warn('Failed to attach onScreenChange handler', error);
    }

    return gui;
  };

  ApplicationClass.prototype.destroy = async function (
    this: FullscreenApplication,
    ...args: unknown[]
  ): Promise<unknown> {
    detachScreenChangeHandler(this);
    detachMobileViewportResyncHandlers(this);

    if (this._onViewportClampModeEvent) {
      window.removeEventListener('ra2web:viewportClampMode', this._onViewportClampModeEvent);
    }
    this._onViewportClampModeEvent = void 0;

    if (this._onFullScreenResyncHandler && this.fullScreen?.onChange?.unsubscribe) {
      this.fullScreen.onChange.unsubscribe(this._onFullScreenResyncHandler);
    }
    this._onFullScreenResyncHandler = void 0;
    clearViewportResyncTimers(this);
    this.viewportClampMode = 'menu';
    restorePortraitViewportMeta(this);
    portraitViewportMetas.delete(this);
    return await originalDestroy.apply(this, args);
  };

  (ApplicationClass.prototype as FullscreenApplication & Record<string, boolean>)[APP_PATCH_FLAG] = true;
}

if (GameScreenClass && !(GameScreenClass.prototype as FullscreenGameScreen & Record<string, boolean>)[GAME_PATCH_FLAG]) {
  const originalGameOnEnter = GameScreenClass.prototype.onEnter;
  const originalGameOnStart = GameScreenClass.prototype.onGameStart;

  GameScreenClass.prototype.onEnter = async function (
    this: FullscreenGameScreen,
    ...args: unknown[]
  ): Promise<unknown> {
    if (isMobileLikeDevice()) {
      dispatchViewportClampMode('menu');
    }
    return await originalGameOnEnter.apply(this, args);
  };

  GameScreenClass.prototype.onGameStart = function (
    this: FullscreenGameScreen,
    ...args: unknown[]
  ): unknown {
    if (isMobileLikeDevice()) {
      dispatchViewportClampMode('dynamic');
    }
    return originalGameOnStart.apply(this, args);
  };

  (GameScreenClass.prototype as FullscreenGameScreen & Record<string, boolean>)[GAME_PATCH_FLAG] = true;
}

if (ReplayScreenClass && !(ReplayScreenClass.prototype as FullscreenReplayScreen & Record<string, boolean>)[REPLAY_PATCH_FLAG]) {
  const originalReplayOnEnter = ReplayScreenClass.prototype.onEnter;
  const originalReplayOnStart = ReplayScreenClass.prototype.onGameStart;

  ReplayScreenClass.prototype.onEnter = async function (
    this: FullscreenReplayScreen,
    ...args: unknown[]
  ): Promise<unknown> {
    if (isMobileLikeDevice()) {
      dispatchViewportClampMode('menu');
    }
    return await originalReplayOnEnter.apply(this, args);
  };

  ReplayScreenClass.prototype.onGameStart = function (
    this: FullscreenReplayScreen,
    ...args: unknown[]
  ): unknown {
    if (isMobileLikeDevice()) {
      dispatchViewportClampMode('dynamic');
    }
    return originalReplayOnStart.apply(this, args);
  };

  (ReplayScreenClass.prototype as FullscreenReplayScreen & Record<string, boolean>)[REPLAY_PATCH_FLAG] = true;
}

if (OptionsScreenClass && !(OptionsScreenClass.prototype as FullscreenOptionsScreen & Record<string, boolean>)[OPTIONS_PATCH_FLAG]) {
  const originalOptionsOnEnter = OptionsScreenClass.prototype.onEnter;
  const originalOptionsOnLeave = OptionsScreenClass.prototype.onLeave;

  OptionsScreenClass.prototype.onEnter = function (
    this: FullscreenOptionsScreen,
    ...args: unknown[]
  ): unknown {
    if (isMobileLikeDevice() && this.inGame) {
      dispatchViewportClampMode('game-menu');
    }
    return originalOptionsOnEnter.apply(this, args);
  };

  OptionsScreenClass.prototype.onLeave = async function (
    this: FullscreenOptionsScreen,
    ...args: unknown[]
  ): Promise<unknown> {
    try {
      return await originalOptionsOnLeave.apply(this, args);
    } finally {
      if (isMobileLikeDevice() && this.inGame) {
        dispatchViewportClampMode('dynamic');
      }
    }
  };

  (OptionsScreenClass.prototype as FullscreenOptionsScreen & Record<string, boolean>)[OPTIONS_PATCH_FLAG] = true;
}

if (MainMenuRootScreenClass && !(MainMenuRootScreenClass.prototype as FullscreenMenuScreen & Record<string, boolean>)[MENU_PATCH_FLAG]) {
  const originalMenuOnViewportChange = MainMenuRootScreenClass.prototype.onViewportChange;

  MainMenuRootScreenClass.prototype.onViewportChange = function (
    this: FullscreenMenuScreen,
    ...args: unknown[]
  ): unknown {
    if (!isMobileLikeDevice()) {
      return originalMenuOnViewportChange?.apply(this, args);
    }
    if (!this.mainMenu) {
      this.updatePrefetchProgressViewport?.();
      return;
    }
    return originalMenuOnViewportChange?.apply(this, args);
  };

  (MainMenuRootScreenClass.prototype as FullscreenMenuScreen & Record<string, boolean>)[MENU_PATCH_FLAG] = true;
}
