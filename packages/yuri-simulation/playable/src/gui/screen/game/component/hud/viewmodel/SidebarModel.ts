import { GameSpeed } from './GameSpeedFacade';
import { SidebarTab } from './SidebarTab';

export enum SidebarItemTargetType {
  Techno,
  Special,
}

export enum SidebarItemStatus {
  Idle,
  InQueue,
  Started,
  OnHold,
  Ready,
}

export enum SidebarCategory {
  Structures,
  Armory,
  Infantry,
  Vehicles,
}

export interface SidebarTechnoRules {
  name: string;
  uiName: string;
  cost: number;
}

export interface SidebarSpecialRules {
  uiName: string;
  sidebarImage: string;
}

export interface SidebarTechnoTarget {
  type: SidebarItemTargetType.Techno;
  rules: SidebarTechnoRules;
}

export interface SidebarSpecialTarget {
  type: SidebarItemTargetType.Special;
  rules: SidebarSpecialRules;
}

export type SidebarItemTarget = SidebarTechnoTarget | SidebarSpecialTarget;

export interface SidebarItem {
  target: SidebarItemTarget;
  cameo: string;
  disabled: boolean;
  progress: number;
  quantity: number;
  status: SidebarItemStatus;
  deliveryBlocked?: boolean;
}

export interface SidebarGameClock {
  currentTime: number;
}

export interface SidebarReplayClock {
  endTick: number;
}

export class SidebarModel {
  powerDrained = 0;
  powerGenerated = 0;
  sellMode = false;
  repairMode = false;
  topTextLeftAlign = false;
  tabs = [
    new SidebarTab(SidebarCategory.Structures),
    new SidebarTab(SidebarCategory.Armory),
    new SidebarTab(SidebarCategory.Infantry),
    new SidebarTab(SidebarCategory.Vehicles),
  ];
  activeTabId = SidebarCategory.Structures;

  constructor(
    readonly game: SidebarGameClock,
    readonly replay?: SidebarReplayClock,
  ) {}

  get activeTab(): SidebarTab {
    return this.tabs[this.activeTabId];
  }

  get currentGameTime(): number {
    return Math.floor(this.game.currentTime / 1e3);
  }

  get replayTime(): number | undefined {
    return this.replay ? Math.floor(this.replay.endTick / GameSpeed.BASE_TICKS_PER_SECOND) : undefined;
  }

  selectTab(category: SidebarCategory): void {
    if (!this.tabs[category].disabled) {
      this.activeTabId = category;
    }
  }
}
