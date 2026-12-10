import type { ControllerScreen } from '../Controller';
import type { MainMenuSidebarButton } from './MainMenuScreenTypes';
import type { MapPreviewSize } from './lobby/MapPreviewRenderer';

export interface MainMenuControllerScreen extends ControllerScreen {
  musicType?: unknown;
  title?: string;
}

export interface MainMenuSound {
  play(sound: number, channel: number): void;
}

export interface MainMenuMusic {
  play(musicType: unknown): Promise<unknown>;
}

export interface MainMenuView {
  getSidebarPreviewSize(): MapPreviewSize;
  hideButtons(): void;
  hideVersion(): void;
  isSidebarCollapsed(): boolean;
  onSidebarToggle: {
    subscribe(listener: () => void): void;
    unsubscribe(listener: () => void): void;
  };
  setButtons(buttons: MainMenuSidebarButton[], multiplayer: boolean): void;
  setContentComponent(component: unknown): void;
  setSidebarMpContent(content: unknown): void;
  setSidebarPreview(preview: unknown): void;
  setSidebarTitle(title: string): void;
  showButtons(): void;
  showVersion(version: unknown): void;
  toggleSidebarPreview(visible: boolean): void;
  toggleVideo(visible: boolean): void;
}
