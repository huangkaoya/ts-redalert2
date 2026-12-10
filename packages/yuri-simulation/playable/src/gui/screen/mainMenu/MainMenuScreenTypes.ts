import type { UiObjectChild } from '../../UiObject';
import type { ScreenType } from './ScreenType';
import type { ScreenType as RootScreenType } from '../ScreenType';
import type { MapPreviewSize } from './lobby/MapPreviewRenderer';

export interface MainMenuStrings {
  get(key: string, ...args: unknown[]): string;
}

export interface MainMenuSidebarButton {
  flashing?: boolean;
  label: string;
  disabled?: boolean;
  tooltip?: string;
  isBottom?: boolean;
  onClick(): void;
}

/** Sidebar MP slot content (icon/text/tooltip). */
export interface MainMenuSidebarMpContent {
  icon?: string;
  text: string;
  tooltip?: string;
}

/**
 * Navigation params for goToScreen / pushScreen / LoginDestination.
 * Concrete screen Params interfaces must stay assignable to this object bag.
 */
export type MainMenuScreenParams = object;

/** Result / bag passed through popScreen (e.g. MapSel). */
export type MainMenuPopScreenParams = object;

/** Preview / main-slot UI node (UiObject or JSX render product). */
export type MainMenuUiNode = UiObjectChild;

export interface MainMenuScreenController {
  goToScreen(screen: ScreenType, params?: MainMenuScreenParams): void;
  popScreen(params?: MainMenuPopScreenParams): Promise<void>;
  setSidebarButtons(buttons: MainMenuSidebarButton[], multiplayer?: boolean): void;
  showSidebarButtons(): void;
  hideSidebarButtons(): Promise<void> | undefined;
  setSidebarMpContent(content: MainMenuSidebarMpContent | undefined): void;
  setSidebarPreview(preview?: MainMenuUiNode): void;
  getSidebarPreviewSize(): MapPreviewSize;
  toggleSidebarPreview(visible: boolean): void;
  showVersion(version: unknown): void;
  hideVersion(): void;
  toggleMainVideo(visible: boolean): void;
  leaveCurrentScreen(): void;
  setMainComponent(component?: MainMenuUiNode): void;
  hasScreen(screen: ScreenType): boolean;
  pushScreen(screen: ScreenType, params?: MainMenuScreenParams): void;
}

export interface MainMenuScreenBase {
  controller: MainMenuScreenController | undefined;
}

/** Shared zero-arg ctor for screens that only need the controller field. */
export type MainMenuScreenConstructor = new () => MainMenuScreenBase;

export interface MainMenuJsxRenderer {
  render(element: unknown): MainMenuUiNode[];
}

export interface LoginDestination {
  params?: MainMenuScreenParams;
  screenType: ScreenType | RootScreenType;
}

export type LoginSuccessHandler = (players: unknown[]) => LoginDestination;
