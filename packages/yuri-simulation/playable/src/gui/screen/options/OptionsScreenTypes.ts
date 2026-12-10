export interface SidebarButton {
  label: string;
  isBottom?: boolean;
  onClick(): void;
}

export interface OptionsScreenController {
  setSidebarButtons(buttons: SidebarButton[]): void;
  showSidebarButtons(): void | Promise<void>;
  hideSidebarButtons(): void | Promise<void>;
  leaveCurrentScreen(): void;
  setMainComponent(component: unknown): void;
}

export interface OptionsJsxRenderer {
  render(view: unknown): unknown[];
}
