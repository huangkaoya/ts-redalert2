import { GameScreen as GameScreenExport } from './gui/screen/game/GameScreen';
import {
  VirtualJoystickLite as VirtualJoystickLiteExport,
  VJOY_ENABLED_PREF_KEY,
} from './gui/screen/game/component/hud/VirtualJoystickLite';
import type { MobileHudLayout, MobileJoystickDisplayMode } from './gui/screen/game/component/hud/MobileHudLayout';
import type { LandscapeJoystickShortcutKey } from './gui/screen/game/component/hud/LandscapeShortcuts';
import { isRaceGameModeId } from './game/race/RaceMode';
import { SideType } from './game/SideType';

interface RectLike {
  height: number;
  width: number;
}

interface ElementLike {
  parentElement?: ElementLike | null;
  getBoundingClientRect?(): RectLike;
}

interface SubscriptionEvent {
  subscribe(listener: () => void): void;
  unsubscribe(listener: () => void): void;
}

export interface JoystickLite {
  beginLandscapeAdjustment(): boolean;
  getLandscapePositionEditing(): boolean;
  getLandscapeAdjustmentSize(): number;
  setLandscapeAdjustmentSize(size: number): void;
  resetLandscapeAdjustment(): void;
  finishLandscapeAdjustment(save: boolean): void;
  readonly displayMode?: MobileJoystickDisplayMode;
  dispose(): void;
  mount(host: ElementLike): boolean;
  onViewportChange?(): void;
  setEnabled?(enabled: boolean, fromPreference: boolean): void;
  setDisplayMode?(mode: MobileJoystickDisplayMode, persist?: boolean): void;
  setMenuOpen(open: boolean): void;
  setMobileHudLayout?(layout: MobileHudLayout | undefined): void;
  setLandscapeShortcuts(keys: readonly LandscapeJoystickShortcutKey[]): void;
  setHudOverlayOpen?(open: boolean): void;
  setPortraitTheme?(theme: 'allied' | 'soviet'): void;
  setPortraitTargetMode?(mode: 'attack_move' | 'force_attack' | 'cancel'): void;
  getPortraitPositionEditing(): boolean;
  getPortraitTargetMode(): 'attack_move' | 'force_attack' | 'cancel' | undefined;
  setPortraitPositionEditing(editing: boolean): void;
}

interface GameScreenRuntime {
  __ra2webVirtualJoystickLite?: JoystickLite;
  __ra2webVirtualJoystickLiteDisposers?: Array<() => void>;
  battleControlApi?: unknown;
  game?: { gameOpts?: { gameMode?: number } };
  hud?: {
    sideType: SideType;
    mobileHudLayout?: MobileHudLayout;
    hudOverlayOpen: boolean;
  };
  localPrefs?: {
    getItem(key: string): string | null | undefined;
  };
  menu?: {
    onCancel?: SubscriptionEvent;
    onOpen?: SubscriptionEvent;
    onQuit?: SubscriptionEvent;
  };
  playerUi?: {
    worldInteraction?: unknown;
  };
  pointer?: {
    canvasMetrics?: {
      canvas?: ElementLike;
    };
    pointerEvents?: unknown;
  };
  uiScene?: {
    getHtmlContainer?(): {
      getElement?(): ElementLike | undefined;
    } | undefined;
  };
  viewport?: {
    value?: { x: number; y: number; width: number; height: number };
    onChange?: SubscriptionEvent;
  };
}

interface GameScreenPrototype {
  __ra2webVirtualJoystickPatched?: boolean;
  initUi(...args: unknown[]): unknown;
  onLeave(...args: unknown[]): Promise<unknown>;
}

interface VirtualJoystickLiteConstructor {
  new (options: {
    battleControlApi: unknown;
    canvasMetrics: unknown;
    getWorldInteraction(): unknown;
    localPrefs: GameScreenRuntime['localPrefs'];
    pointerEvents: unknown;
  }): JoystickLite;
}

interface GameScreenConstructor {
  prototype: GameScreenPrototype;
}

// GameScreen export is an untyped `let` binding; VirtualJoystickLite is a typed ctor.
const GameScreen = GameScreenExport as GameScreenConstructor;
const VirtualJoystickLite = VirtualJoystickLiteExport as VirtualJoystickLiteConstructor;

let activeGameScreen: GameScreenRuntime | undefined;

function isMobileLikeDevice(): boolean {
  try {
    return !!window.matchMedia?.('(pointer: coarse)')?.matches || (navigator.maxTouchPoints ?? 0) > 0 || 'ontouchstart' in window;
  } catch (_error) {
    return false;
  }
}

function hasNonZeroRect(element: ElementLike | null | undefined): boolean {
  const rect = element?.getBoundingClientRect?.();
  return !!rect && rect.width > 8 && rect.height > 8;
}

function chooseMountHost(uiSceneRoot: ElementLike | undefined, canvas: ElementLike | undefined): { key: string; el: ElementLike } | undefined {
  const candidates = [
    { key: 'uiSceneRoot', el: uiSceneRoot },
    { key: 'uiSceneRootParent', el: uiSceneRoot?.parentElement },
    { key: 'canvasParent', el: canvas?.parentElement },
  ];
  const seen = new Set<ElementLike>();
  for (const candidate of candidates) {
    const element = candidate.el;
    if (!element || seen.has(element)) continue;
    seen.add(element);
    if (hasNonZeroRect(element)) return { key: candidate.key, el: element };
  }
  const fallback = uiSceneRoot || canvas?.parentElement;
  return fallback ? { key: 'fallbackPrimary', el: fallback } : undefined;
}

function cleanupOrphanJoystickRoots(): void {
  try {
    document.querySelectorAll?.('.ra2web-vjoy-lite')?.forEach((element) => {
      try {
        element.remove?.();
      } catch (_error) {}
    });
  } catch (_error) {}
}

function isJoystickRequested(screen: GameScreenRuntime): boolean {
  // Racing owns its touch controls and must not mount the RTS command cluster.
  if (isRaceGameModeId(screen.game?.gameOpts?.gameMode)) return false;
  return (
    isMobileLikeDevice() ||
    screen.localPrefs?.getItem?.(VJOY_ENABLED_PREF_KEY) === '1'
  );
}

function subscribeEvent(event: SubscriptionEvent | undefined, listener: () => void, disposers: Array<() => void>): void {
  if (!event?.subscribe || !event.unsubscribe) return;
  event.subscribe(listener);
  disposers.push(() => {
    try {
      event.unsubscribe(listener);
    } catch (_error) {}
  });
}

function mountJoystickLite(screen: GameScreenRuntime): void {
  if (!isJoystickRequested(screen) || screen.__ra2webVirtualJoystickLite) return;
  cleanupOrphanJoystickRoots();
  const uiSceneRoot = screen.uiScene?.getHtmlContainer?.()?.getElement?.();
  const pointerEvents = screen.pointer?.pointerEvents;
  const canvasMetrics = screen.pointer?.canvasMetrics;
  const battleControlApi = screen.battleControlApi;
  const mountHost = chooseMountHost(uiSceneRoot, canvasMetrics?.canvas)?.el;
  if (!uiSceneRoot || !pointerEvents || !canvasMetrics || !battleControlApi || !mountHost) return;
  const joystick = new VirtualJoystickLite({
    pointerEvents,
    battleControlApi,
    canvasMetrics,
    localPrefs: screen.localPrefs,
    getWorldInteraction: () => screen.playerUi?.worldInteraction,
  });
  if (!joystick.mount(mountHost)) return;
  joystick.setMobileHudLayout?.(screen.hud?.mobileHudLayout);
  if (screen.hud) joystick.setPortraitTheme?.(screen.hud.sideType === SideType.GDI ? 'allied' : 'soviet');
  joystick.setHudOverlayOpen?.(screen.hud?.hudOverlayOpen ?? false);
  const disposers: Array<() => void> = [];
  subscribeEvent(screen.menu?.onOpen, () => joystick.setMenuOpen(true), disposers);
  subscribeEvent(screen.menu?.onCancel, () => joystick.setMenuOpen(false), disposers);
  subscribeEvent(screen.menu?.onQuit, () => joystick.setMenuOpen(true), disposers);
  subscribeEvent(
    screen.viewport?.onChange,
    () => {
      joystick.setMobileHudLayout?.(screen.hud?.mobileHudLayout);
      if (screen.hud) joystick.setPortraitTheme?.(screen.hud.sideType === SideType.GDI ? 'allied' : 'soviet');
      joystick.setHudOverlayOpen?.(screen.hud?.hudOverlayOpen ?? false);
      joystick.onViewportChange?.();
    },
    disposers,
  );
  screen.__ra2webVirtualJoystickLite = joystick;
  screen.__ra2webVirtualJoystickLiteDisposers = disposers;
  window.__ra2webVirtualJoystickLite = joystick;
}

function unmountJoystickLite(screen: GameScreenRuntime): void {
  const disposers = screen.__ra2webVirtualJoystickLiteDisposers || [];
  disposers.forEach((dispose) => {
    try {
      dispose();
    } catch (_error) {}
  });
  const joystick = screen.__ra2webVirtualJoystickLite;
  if (joystick) {
    joystick.dispose?.();
    if (window.__ra2webVirtualJoystickLite === joystick) window.__ra2webVirtualJoystickLite = undefined;
    screen.__ra2webVirtualJoystickLite = undefined;
    screen.__ra2webVirtualJoystickLiteDisposers = [];
  }
}

if (GameScreen && !GameScreen.prototype.__ra2webVirtualJoystickPatched) {
  const originalInitUi = GameScreen.prototype.initUi;
  const originalOnLeave = GameScreen.prototype.onLeave;
  GameScreen.prototype.initUi = function (this: GameScreenRuntime, ...args: unknown[]): unknown {
    const result = originalInitUi.apply(this, args);
    activeGameScreen = this;
    if (isJoystickRequested(this)) mountJoystickLite(this);
    else unmountJoystickLite(this);
    return result;
  };
  GameScreen.prototype.onLeave = async function (this: GameScreenRuntime, ...args: unknown[]): Promise<unknown> {
    unmountJoystickLite(this);
    if (activeGameScreen === this) activeGameScreen = undefined;
    return await originalOnLeave.apply(this, args);
  };
  window.__ra2webVirtualJoystickLiteMountActiveGame = () => {
    if (activeGameScreen) mountJoystickLite(activeGameScreen);
  };
  GameScreen.prototype.__ra2webVirtualJoystickPatched = true;
}
