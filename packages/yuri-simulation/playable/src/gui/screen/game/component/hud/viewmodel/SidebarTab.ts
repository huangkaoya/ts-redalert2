import type { SidebarCategory, SidebarItem } from './SidebarModel';

export class SidebarTab {
  items: SidebarItem[] = [];
  needsUpdate = true;
  flashing = false;

  constructor(readonly id: SidebarCategory) {}

  get disabled(): boolean {
    return !this.items.length;
  }
}
