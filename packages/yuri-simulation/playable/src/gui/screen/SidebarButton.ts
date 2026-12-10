export interface SidebarButton {
  label: string;
  isBottom?: boolean;
  onClick(): void | Promise<void>;
}
