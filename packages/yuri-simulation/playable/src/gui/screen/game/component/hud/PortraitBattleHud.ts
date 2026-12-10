import { SideType } from '../../../../../game/SideType';
import { HtmlContainer } from '../../../../HtmlContainer';
import { UiObject } from '../../../../UiObject';
import { UiComponent } from '../../../../jsx/UiComponent';
import type { KeyCommandTypeValue } from '../../worldInteraction/keyboard/KeyCommandType';
import type { SidebarCardClickEvent } from './SidebarCard';
import { CombatantSidebarModel } from './viewmodel/CombatantSidebarModel';
import { SIDEBAR_EXIT_BLOCKED_KEY } from './SidebarCameoAssets';
import {
  SidebarCategory,
  SidebarItemStatus,
  SidebarItemTargetType,
  type SidebarItem,
  type SidebarModel,
} from './viewmodel/SidebarModel';
import './PortraitBattleHud.css';
import { PortraitCameoRenderer } from './PortraitCameoRenderer';
import { portraitCategoryIcons } from './PortraitHudIcons';
import buildExpandIcon from '../../../../../../resources/mobile-hud/portrait-build-expand.png';
import buildCollapseIcon from '../../../../../../resources/mobile-hud/portrait-build-collapse.png';
import { defaultPortraitShortcuts, PortraitShortcutGestures, portraitCommands, PORTRAIT_SHORTCUTS_STORAGE_KEY, readPortraitShortcuts, type PortraitShortcutCommand } from './PortraitShortcuts';

export interface PortraitBattleHudProps {
  viewport: ScreenRect;
  sidebarModel: SidebarModel;
  sideType: SideType;
  strings: StringLookup;
  persistentHoverTags: Readonly<{ value: boolean }>;
  getCameo(item: SidebarItem): HTMLCanvasElement;
  productionClock: { sheet: HTMLCanvasElement; frameCount: number };
  textColor: string;
  getCost(item: SidebarItem): number | undefined;
  onSlotClick(event: SidebarCardClickEvent): void;
  onTabClick(category: SidebarCategory): void;
  onOptionsClick(): void;
  onDiplomacyClick(): void;
  onCommand(command: KeyCommandTypeValue): void;
  onOverlayChange(open: boolean): void;
  radarCollapsed: boolean;
  radarExpandedHeight: number;
  getCancelModeActive(): boolean;
  getJoystickPositionEditing(): boolean | undefined;
  onJoystickPositionEditingChange(editing: boolean): void;
}

type Drawer = 'closed' | 'tools' | 'commands' | 'shortcuts';
type OpenDrawer = Exclude<Drawer, 'closed'>;

interface PortraitHudState {
  drawer: Drawer;
  buildExpanded: boolean;
  tab: SidebarCategory | 'all';
  scroll: Map<string, number>;
}

interface ItemCard {
  item: SidebarItem;
  root: HTMLElement;
  primary: HTMLButtonElement;
  overlay: HTMLCanvasElement;
  tag: HTMLSpanElement;
}

const stateByModel = new WeakMap<SidebarModel, PortraitHudState>();
const tabs: ReadonlyArray<{ id: SidebarCategory; label: string }> = [
  { id: SidebarCategory.Structures, label: '建筑' },
  { id: SidebarCategory.Armory, label: '防御' },
  { id: SidebarCategory.Infantry, label: '步兵' },
  { id: SidebarCategory.Vehicles, label: '载具' },
];
const statusNames: Record<SidebarItemStatus, string> = {
  [SidebarItemStatus.Idle]: 'idle',
  [SidebarItemStatus.InQueue]: 'queued',
  [SidebarItemStatus.Started]: 'building',
  [SidebarItemStatus.OnHold]: 'paused',
  [SidebarItemStatus.Ready]: 'ready',
};
function setText(element: HTMLElement, text: string): void {
  if (element.textContent !== text) element.textContent = text;
}

function itemId(item: SidebarItem): string {
  return item.target.type === SidebarItemTargetType.Techno
    ? item.target.rules.name
    : item.target.rules.sidebarImage;
}

function createElement<Tag extends keyof HTMLElementTagNameMap>(tag: Tag, className: string): HTMLElementTagNameMap[Tag] {
  const element = document.createElement(tag);
  element.className = className;
  return element;
}

/** A portrait-only view of the existing sidebar model and battle actions. */
export class PortraitBattleHud extends UiComponent<PortraitBattleHudProps, UiObject> {
  private declare root: HTMLDivElement;
  private declare state: PortraitHudState;
  private declare visible: boolean;
  private declare menuOpen: boolean;
  private declare lastOverlayOpen: boolean;
  private declare credits: HTMLElement;
  private declare power: HTMLElement;
  private declare powerMeter: HTMLProgressElement;
  private declare drawer: HTMLElement;
  private declare drawerTitle: HTMLElement;
  private declare drawerHint: HTMLElement;
  private declare tabBar: HTMLElement;
  private declare tabButtons: Map<SidebarCategory, HTMLButtonElement>;
  private declare navButtons: Map<OpenDrawer, HTMLButtonElement>;
  private declare productionDock: HTMLElement;
  private declare productionToggle: HTMLButtonElement;
  private declare productionToggleIcon: HTMLImageElement;
  private declare cameoRenderer: PortraitCameoRenderer;
  private declare productionScroll: HTMLElement;
  private declare productionGestures: PortraitShortcutGestures;
  private declare joystickPositionButton: HTMLButtonElement;
  private declare toolsButton: HTMLButtonElement;
  private declare toolsGrid: HTMLElement;
  private declare productionSignature: string;
  private declare shortcutBar: HTMLElement;
  private declare shortcutGestures: PortraitShortcutGestures;
  private declare shortcutEditor: HTMLElement;
  private declare shortcuts: PortraitShortcutCommand[];
  private declare scrollArea: HTMLElement;
  private declare itemGrid: HTMLElement;
  private declare commandGrid: HTMLElement;
  private declare cards: Map<string, ItemCard>;
  private declare listSignature: string;
  private declare renderedScrollKey: string;

  createUiObject(): UiObject {
    const model = this.props.sidebarModel;
    const saved = stateByModel.get(model);
    this.state = saved ?? { drawer: 'closed', buildExpanded: false, tab: 'all', scroll: new Map<string, number>() };
    stateByModel.set(model, this.state);
    this.visible = true;
    this.menuOpen = false;
    this.lastOverlayOpen = this.state.drawer !== 'closed';
    this.cards = new Map();
    this.cameoRenderer = new PortraitCameoRenderer({ strings: this.props.strings, textColor: this.props.textColor, clock: this.props.productionClock });
    this.productionSignature = '';
    this.shortcuts = readPortraitShortcuts(localStorage);
    this.tabButtons = new Map();
    this.navButtons = new Map();
    this.listSignature = '';
    this.renderedScrollKey = '';

    this.root = createElement('div', 'ra2web-portrait-battle-hud');
    this.root.dataset.side = this.props.sideType === SideType.GDI ? 'allied' : 'soviet';
    this.root.setAttribute('aria-label', '竖屏战斗控制台');
    for (const eventName of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'mousedown', 'mouseup', 'touchstart', 'touchmove', 'touchend', 'touchcancel']) {
      this.root.addEventListener(eventName, (event) => event.stopPropagation());
    }
    this.root.addEventListener('contextmenu', (event) => event.preventDefault());
    this.root.addEventListener('click', (event) => event.stopPropagation());
    this.buildTopBar();
    this.buildProductionDock();
    this.buildDrawer();
    this.buildShortcutBar();
    this.setRadarCollapsed(this.props.radarCollapsed);
    this.updateModel();
    this.updateDrawer();

    const html = new HtmlContainer();
    html.setElement(this.root);
    html.setSize(this.props.viewport.width, this.props.viewport.height);
    const object = new UiObject(new THREE.Object3D(), html);
    object.setPosition(this.props.viewport.x, this.props.viewport.y);
    object.setZIndex(50);
    this.props.onOverlayChange(this.lastOverlayOpen);
    return object;
  }

  onFrame(): void {
    this.updateModel();
    if (this.state.drawer !== 'closed') this.updateDrawer();
  }

  onRender(): void {
    if (this.renderedScrollKey) this.scrollArea.scrollTop = this.state.scroll.get(this.renderedScrollKey) ?? 0;
  }

  getOverlayOpen(): boolean {
    return this.visible && !this.menuOpen && this.state.drawer !== 'closed';
  }

  setRadarCollapsed(collapsed: boolean): void {
    if (this.root.dataset.radarCollapsed === String(collapsed)) return;
    this.root.dataset.radarCollapsed = String(collapsed);
    this.root.style.setProperty('--portrait-production-top', `${this.productionTop(collapsed)}px`);
    this.productionGestures.syncScrollPosition();
  }

  private productionTop(radarCollapsed: boolean): number {
    return radarCollapsed ? 64 : 64 + this.props.radarExpandedHeight + 8;
  }

  setMenuOpen(open: boolean): void {
    this.menuOpen = open;
    this.updateVisibility();
  }

  hide(): void {
    this.visible = false;
    this.updateVisibility();
  }

  show(): void {
    this.visible = true;
    this.updateVisibility();
  }

  onDispose(): void {
    this.shortcutGestures.dispose();
    this.productionGestures.dispose();
    this.saveScroll();
  }

  private updateVisibility(): void {
    if (!this.visible || this.menuOpen) {
      this.shortcutGestures.cancel();
      this.productionGestures.cancel();
    }
    this.getUiObject().setVisible(this.visible && !this.menuOpen);
    this.emitOverlayChange();
  }

  private emitOverlayChange(): void {
    const open = this.getOverlayOpen();
    if (open === this.lastOverlayOpen) return;
    this.lastOverlayOpen = open;
    this.props.onOverlayChange(open);
  }

  private button(label: string, action: string, onClick: () => void, className = ''): HTMLButtonElement {
    const button = createElement('button', `portrait-hud-button ${className}`);
    button.type = 'button';
    button.textContent = label;
    button.dataset.portraitAction = action;
    button.addEventListener('click', onClick);
    return button;
  }

  private buildTopBar(): void {
    const top = createElement('header', 'portrait-hud-top portrait-hud-frame');
    const creditsGroup = createElement('div', 'portrait-hud-resource');
    const creditLabel = createElement('span', 'portrait-hud-resource-label');
    creditLabel.textContent = this.props.sidebarModel instanceof CombatantSidebarModel ? '资金' : '时间';
    this.credits = createElement('strong', 'portrait-hud-resource-value');
    this.credits.dataset.portraitValue = 'credits';
    creditsGroup.append(creditLabel, this.credits);
    const powerGroup = createElement('div', 'portrait-hud-resource portrait-hud-power');
    const powerLabel = createElement('span', 'portrait-hud-resource-label');
    powerLabel.textContent = '电力';
    this.power = createElement('strong', 'portrait-hud-resource-value');
    this.power.dataset.portraitValue = 'power';
    this.powerMeter = createElement('progress', 'portrait-hud-power-meter');
    this.powerMeter.max = 1;
    this.powerMeter.setAttribute('aria-label', '电力负荷');
    powerGroup.append(powerLabel, this.power, this.powerMeter);
    top.append(creditsGroup, powerGroup);
    this.root.appendChild(top);
  }

  private buildNavigation(): void {
    const nav = this.toolsGrid = createElement('nav', 'portrait-hud-tools');
    nav.setAttribute('aria-label', '战斗操作');
    this.joystickPositionButton = this.button('移动摇杆', 'move-joystick', () => {
      const editing = this.props.getJoystickPositionEditing();
      if (editing === undefined) throw new Error('Portrait joystick is not mounted');
      this.closeDrawer();
      this.props.onJoystickPositionEditingChange(!editing);
      this.updateJoystickPositionButton();
    }, 'portrait-hud-nav-button portrait-hud-joystick-position');
    this.joystickPositionButton.setAttribute('aria-label', '移动摇杆位置');
    this.joystickPositionButton.title = '移动摇杆位置：点击后拖动摇杆区域，再次点击固定';
    nav.appendChild(this.joystickPositionButton);
    for (const [key, label, icon] of [['commands', '指令', '⌘']] as const) {
      const button = this.button('', key, () => this.toggleDrawer(key), 'portrait-hud-nav-button');
      const symbol = createElement('span', 'portrait-hud-nav-icon');
      symbol.textContent = icon;
      const caption = createElement('span', 'portrait-hud-nav-label');
      caption.textContent = label;
      button.append(symbol, caption);
      this.navButtons.set(key, button);
      nav.appendChild(button);
    }
    nav.appendChild(this.button('⚑ 外交', 'diplomacy', () => {
      this.closeDrawer();
      this.props.onDiplomacyClick();
    }, 'portrait-hud-nav-button'));
    const menu = this.button('', 'menu', () => {
      this.closeDrawer();
      this.props.onOptionsClick();
    }, 'portrait-hud-nav-button');
    const menuIcon = createElement('span', 'portrait-hud-nav-icon');
    menuIcon.textContent = '☰';
    const menuLabel = createElement('span', 'portrait-hud-nav-label');
    menuLabel.textContent = '菜单';
    menu.append(menuIcon, menuLabel);
    nav.appendChild(menu);
    nav.appendChild(this.button('快捷设置', 'edit-shortcuts', () => this.toggleDrawer('shortcuts'), 'portrait-hud-nav-button'));
  }

  private updateJoystickPositionButton(): void {
    const editing = this.props.getJoystickPositionEditing();
    this.joystickPositionButton.disabled = editing === undefined;
    this.joystickPositionButton.setAttribute('aria-pressed', String(editing === true));
    setText(this.joystickPositionButton, editing ? '固定摇杆' : '移动摇杆');
    if (this.toolsButton) {
      setText(this.toolsButton, editing ? '✓' : '⋯');
      this.toolsButton.setAttribute('aria-label', editing ? '固定摇杆位置' : '更多战斗功能');
      this.toolsButton.title = editing ? '固定摇杆位置' : '更多：移动摇杆、指令、外交、菜单、快捷设置';
    }
  }

  private buildDrawer(): void {
    this.drawer = createElement('section', 'portrait-hud-drawer portrait-hud-frame');
    this.drawer.setAttribute('aria-label', '战斗操作面板');
    const heading = createElement('div', 'portrait-hud-drawer-heading');
    const titleGroup = createElement('div', 'portrait-hud-drawer-title-group');
    this.drawerTitle = createElement('strong', 'portrait-hud-drawer-title');
    this.drawerHint = createElement('span', 'portrait-hud-drawer-hint');
    titleGroup.append(this.drawerTitle, this.drawerHint);
    const close = this.button('收起 ×', 'close', () => this.closeDrawer(), 'portrait-hud-close');
    heading.append(titleGroup, close);
    this.scrollArea = createElement('div', 'portrait-hud-scroll');
    this.scrollArea.dataset.portraitScroll = 'drawer';
    this.scrollArea.addEventListener('scroll', () => this.saveScroll(), { passive: true });
    this.commandGrid = createElement('div', 'portrait-hud-commands');
    this.shortcutEditor = createElement('div', 'portrait-hud-shortcut-editor');
    this.buildCommands();
    this.buildNavigation();
    this.renderShortcutEditor();
    this.scrollArea.append(this.toolsGrid, this.commandGrid, this.shortcutEditor);
    this.drawer.append(heading, this.scrollArea);
    this.root.appendChild(this.drawer);
  }

  private buildCommands(): void {
    for (const entry of portraitCommands) {
      const button = this.button('', 'command', () => {
        this.closeDrawer();
        this.props.onCommand(entry.command);
      }, 'portrait-hud-command');
      const icon = createElement('span', 'portrait-hud-command-icon');
      icon.textContent = entry.icon;
      const label = createElement('span', 'portrait-hud-command-label');
      label.textContent = entry.label;
      button.append(icon, label);
      button.dataset.portraitCommand = entry.command;
      this.commandGrid.appendChild(button);
    }
  }

  private buildProductionDock(): void {
    this.productionDock = createElement('section', 'portrait-hud-production portrait-hud-frame');
    this.productionDock.dataset.portraitProduction = '';
    this.productionDock.setAttribute('aria-label', '建造列表');
    this.tabBar = createElement('div', 'portrait-hud-tabs');
    this.tabBar.setAttribute('role', 'tablist');
    this.tabBar.setAttribute('aria-label', '建造分类');
    for (const tab of tabs) {
      const button = this.button('', 'tab', () => this.selectBuildTab(tab.id), 'portrait-hud-tab');
      button.dataset.portraitTab = String(tab.id);
      button.setAttribute('role', 'tab');
      button.setAttribute('aria-label', tab.label);
      button.title = tab.label;
      const icon = document.createElement('img');
      icon.src = portraitCategoryIcons[tab.id];
      icon.alt = '';
      icon.draggable = false;
      button.append(icon);
      this.tabButtons.set(tab.id, button);
      this.tabBar.appendChild(button);
    }
    this.productionScroll = createElement('div', 'portrait-hud-production-scroll');
    this.productionScroll.dataset.portraitScroll = 'production';
    this.productionScroll.addEventListener('scroll', () => {
      this.state.scroll.set(this.productionScrollKey(), this.productionScroll.scrollTop);
    }, { passive: true });
    this.productionGestures = new PortraitShortcutGestures(this.productionScroll, 'button', 'y', (button, duration) => {
      const id = button.dataset.item;
      const card = id === undefined ? undefined : this.cards.get(id);
      if (!card) throw new Error('Production touch has no corresponding portrait card');
      this.activateItem(card.item, duration, true);
    });
    this.itemGrid = createElement('div', 'portrait-hud-items');
    this.productionScroll.append(this.itemGrid);
    this.productionDock.append(this.productionScroll, this.tabBar);
    this.root.appendChild(this.productionDock);
  }

  private productionScrollKey(): string {
    return this.state.buildExpanded ? `build:${this.state.tab}` : 'production';
  }

  private selectBuildTab(tab: SidebarCategory): void {
    this.state.scroll.set(this.productionScrollKey(), this.productionScroll.scrollTop);
    this.state.tab = this.state.tab === tab ? 'all' : tab;
    if (this.state.tab !== 'all') this.props.onTabClick(this.state.tab);
    this.productionSignature = '';
    this.updateProductionDock();
  }

  private setBuildExpanded(expanded: boolean): void {
    this.state.scroll.set(this.productionScrollKey(), this.productionScroll.scrollTop);
    this.productionGestures.cancel();
    this.state.buildExpanded = expanded;
    if (expanded) {
      this.closeDrawer();
      if (this.props.getJoystickPositionEditing() === true) {
        this.props.onJoystickPositionEditingChange(false);
        this.updateJoystickPositionButton();
      }
      this.state.tab = 'all';
    }
    this.productionSignature = '';
    this.updateProductionDock();
    this.emitOverlayChange();
  }

  private updateProductionDock(): void {
    const expanded = this.state.buildExpanded;
    const allItems = this.props.sidebarModel.tabs.flatMap((tab) => tab.items);
    const items = expanded
      ? this.state.tab === 'all' ? allItems : this.props.sidebarModel.tabs[this.state.tab].items
      : this.getOngoingItems();
    const signature = `${this.productionScrollKey()}:${items.map((item) => `${itemId(item)}:${item.cameo}`).join('|')}`;
    this.root.dataset.portraitBuildExpanded = String(expanded);
    this.root.dataset.portraitBuildCategory = String(this.state.tab);
    this.productionToggle.setAttribute('aria-expanded', String(expanded));
    this.productionToggle.setAttribute('aria-label', expanded ? '收起建造列表' : '展开建造列表');
    this.productionToggle.title = expanded ? '收起：只显示建造中、暂停和就绪项目' : '展开：查看全部可建造项目';
    const toggleIcon = expanded ? buildCollapseIcon : buildExpandIcon;
    if (this.productionToggleIcon.getAttribute('src') !== toggleIcon) this.productionToggleIcon.src = toggleIcon;
    this.tabBar.hidden = !expanded;
    for (const [category, button] of this.tabButtons) {
      button.setAttribute('aria-selected', String(this.state.tab === category));
      button.setAttribute('aria-pressed', String(this.state.tab === category));
    }
    const contentChanged = signature !== this.productionSignature;
    if (contentChanged) {
      this.productionGestures.cancel();
      this.cards.clear();
      this.itemGrid.replaceChildren(...items.map((item) => this.createCard(item, this.cards).root));
      this.productionSignature = signature;
    }
    for (const item of items) this.updateCard(this.cards.get(itemId(item))!, item);
    this.productionScroll.hidden = !expanded && items.length === 0;
    this.productionDock.hidden = !expanded && items.length === 0;
    if (contentChanged) {
      this.productionScroll.scrollTop = this.state.scroll.get(this.productionScrollKey()) ?? 0;
      this.productionGestures.syncScrollPosition();
    }
  }

  private buildShortcutBar(): void {
    const bar = createElement('nav', 'portrait-hud-shortcut-bar portrait-hud-frame');
    bar.setAttribute('aria-label', '可自定义快捷栏');
    this.shortcutBar = createElement('div', 'portrait-hud-shortcuts');
    this.shortcutGestures = new PortraitShortcutGestures(this.shortcutBar);
    const controls = createElement('div', 'portrait-hud-shortcut-controls');
    this.productionToggle = this.button('', 'build', () => this.setBuildExpanded(!this.state.buildExpanded), 'portrait-hud-build-toggle');
    this.productionToggleIcon = document.createElement('img');
    this.productionToggleIcon.alt = '';
    this.productionToggleIcon.draggable = false;
    this.productionToggle.appendChild(this.productionToggleIcon);
    this.toolsButton = this.button('⋯', 'tools', () => {
      if (this.props.getJoystickPositionEditing() === true) {
        this.props.onJoystickPositionEditingChange(false);
        this.updateJoystickPositionButton();
      } else this.toggleDrawer('tools');
    }, 'portrait-hud-tools-toggle');
    this.toolsButton.setAttribute('aria-label', '更多战斗功能');
    this.navButtons.set('tools', this.toolsButton);
    controls.append(this.productionToggle, this.toolsButton);
    bar.append(this.shortcutBar, controls);
    this.root.appendChild(bar);
    this.renderShortcutBar();
  }

  private renderShortcutBar(): void {
    this.shortcutGestures.cancel();
    const buttons = this.shortcuts.map((command) => {
      const entry = portraitCommands.find((entry) => entry.command === command)!;
      const button = this.button(entry.caption, 'shortcut', () => {
        this.closeDrawer();
        this.props.onCommand(command);
      }, 'portrait-hud-shortcut');
      button.dataset.portraitShortcut = command;
      button.title = entry.label;
      button.setAttribute('aria-label', `快捷：${entry.label}`);
      return button;
    });
    const pages: HTMLDivElement[] = [];
    for (let offset = 0; offset < buttons.length; offset += 10) {
      const page = createElement('div', 'portrait-hud-shortcut-page');
      page.append(...buttons.slice(offset, offset + 10));
      pages.push(page);
    }
    this.shortcutBar.replaceChildren(...pages);
    this.shortcutGestures.syncScrollPosition();
  }

  private saveShortcuts(): void {
    localStorage.setItem(PORTRAIT_SHORTCUTS_STORAGE_KEY, JSON.stringify(this.shortcuts));
    this.renderShortcutBar();
    this.renderShortcutEditor();
  }

  private renderShortcutEditor(): void {
    const reset = this.button('恢复默认快捷键', 'shortcuts-reset', () => {
      this.shortcuts = [...defaultPortraitShortcuts];
      this.saveShortcuts();
    });
    const rows = this.shortcuts.map((command, index) => {
      const row = createElement('div', 'portrait-hud-shortcut-row');
      row.dataset.shortcutId = command;
      const label = createElement('strong', 'portrait-hud-shortcut-name');
      const entry = portraitCommands.find((entry) => entry.command === command)!;
      label.textContent = `${index + 1}. ${entry.label}`;
      const actions = createElement('div', 'portrait-hud-shortcut-actions');
      const move = (offset: -1 | 1): void => {
        const destination = index + offset;
        this.shortcuts.splice(index, 1);
        this.shortcuts.splice(destination, 0, command);
        this.saveShortcuts();
      };
      const up = this.button('前移', 'shortcut-up', () => move(-1));
      const down = this.button('后移', 'shortcut-down', () => move(1));
      const remove = this.button('移除', 'shortcut-remove', () => {
        this.shortcuts.splice(index, 1);
        this.saveShortcuts();
      });
      up.disabled = index === 0;
      down.disabled = index === this.shortcuts.length - 1;
      for (const button of [up, down, remove]) button.setAttribute('aria-label', `${entry.label}：${button.textContent}`);
      actions.append(up, down, remove);
      row.append(label, actions);
      return row;
    });
    const available = portraitCommands.filter((entry) => !this.shortcuts.includes(entry.command)).map((entry) => {
      const button = this.button(`＋ ${entry.label}`, 'shortcut-add', () => {
        this.shortcuts.push(entry.command);
        this.saveShortcuts();
      });
      button.dataset.shortcutId = entry.command;
      return button;
    });
    this.shortcutEditor.replaceChildren(reset, ...rows, ...available);
  }

  private toggleDrawer(drawer: OpenDrawer): void {
    this.saveScroll();
    this.state.drawer = this.state.drawer === drawer ? 'closed' : drawer;
    this.listSignature = '';
    this.updateDrawer();
    this.emitOverlayChange();
  }

  closeDrawer(): void {
    this.saveScroll();
    this.state.drawer = 'closed';
    this.updateDrawer();
    this.emitOverlayChange();
  }

  private saveScroll(): void {
    if (this.renderedScrollKey) this.state.scroll.set(this.renderedScrollKey, this.scrollArea.scrollTop);
  }

  private getOngoingItems(): SidebarItem[] {
    return this.props.sidebarModel.tabs.flatMap((tab) => tab.items).filter((item) =>
      item.status === SidebarItemStatus.Started || item.status === SidebarItemStatus.OnHold || item.status === SidebarItemStatus.Ready);
  }

  private updateModel(): void {
    const model = this.props.sidebarModel;
    const credits = model instanceof CombatantSidebarModel ? model.credits.toLocaleString('zh-CN') : this.formatTime(model.currentGameTime);
    setText(this.credits, credits);
    setText(this.power, `${Math.floor(model.powerDrained)} / ${Math.floor(model.powerGenerated)}`);
    const lowPower = model.powerDrained > model.powerGenerated;
    this.root.dataset.lowPower = String(lowPower);
    this.powerMeter.value = model.powerGenerated > 0 ? Math.min(1, model.powerDrained / model.powerGenerated) : 0;
    this.powerMeter.setAttribute('aria-valuetext', lowPower ? '电力不足' : '电力正常');
    this.updateProductionDock();
    this.updateJoystickPositionButton();
    for (const tab of tabs) {
      const button = this.tabButtons.get(tab.id)!;
      const modelTab = model.tabs[tab.id];
      // Categories are view filters; each item's own disabled state controls production.
      button.dataset.ready = String(modelTab.flashing);
    }
  }

  private updateDrawer(): void {
    const mode = this.state.drawer;
    this.root.dataset.portraitDrawer = mode;
    this.drawer.hidden = mode === 'closed';
    for (const [key, button] of this.navButtons) button.setAttribute('aria-expanded', String(mode === key));
    if (mode === 'closed') return;
    this.commandGrid.hidden = mode !== 'commands';
    this.shortcutEditor.hidden = mode !== 'shortcuts';
    this.toolsGrid.hidden = mode !== 'tools';
    setText(this.drawerTitle, mode === 'tools' ? '战斗功能' : mode === 'shortcuts' ? '编辑快捷栏' : '战术指令');
    setText(this.drawerHint, mode === 'tools' ? '' : mode === 'shortcuts' ? '前后移调整顺序 · 自动保存' : '先选择单位，再执行指令');
    this.drawerHint.hidden = mode === 'tools';
    const scrollKey = mode;
    if (scrollKey !== this.renderedScrollKey) {
      this.renderedScrollKey = scrollKey;
      this.listSignature = '';
    }
    if (this.listSignature !== mode) {
      this.scrollArea.scrollTop = this.state.scroll.get(scrollKey) ?? 0;
      this.listSignature = mode;
    }
  }

  private createCard(item: SidebarItem, cards: Map<string, ItemCard>): ItemCard {
    const id = itemId(item);
    const root = createElement('article', 'portrait-hud-card');
    root.dataset.portraitItem = id;
    const primary = this.button('', 'produce', () => this.activateItem(cards.get(id)!.item, 0, false), 'portrait-hud-cameo-button');
    primary.dataset.item = id;
    const image = createElement('img', 'portrait-hud-cameo');
    image.src = this.props.getCameo(item).toDataURL('image/png');
    image.alt = '';
    image.draggable = false;
    const overlay = createElement('canvas', 'portrait-hud-cameo-overlay');
    overlay.dataset.portraitCameoOverlay = '';
    overlay.dataset.source = 'SidebarCard';
    overlay.setAttribute('aria-hidden', 'true');
    const art = createElement('span', 'portrait-hud-cameo-art');
    const tag = createElement('span', 'portrait-hud-item-tag');
    tag.dataset.portraitItemTag = '';
    tag.setAttribute('aria-hidden', 'true');
    art.append(image, tag, overlay);
    primary.append(art);
    root.append(primary);
    const view: ItemCard = { item, root, primary, overlay, tag };
    cards.set(id, view);
    return view;
  }

  private updateCard(card: ItemCard, item: SidebarItem): void {
    card.item = item;
    const name = this.props.strings.get(item.target.rules.uiName);
    const cost = this.props.getCost(item);
    const ready = item.status === SidebarItemStatus.Ready;
    const paused = item.status === SidebarItemStatus.OnHold;
    const blockedLabel = item.deliveryBlocked ? this.props.strings.get(SIDEBAR_EXIT_BLOCKED_KEY) : undefined;
    card.root.dataset.status = statusNames[item.status];
    card.root.dataset.disabled = String(item.disabled);
    const costLabel = cost === undefined ? '特殊能力' : `$ ${cost.toLocaleString('zh-CN')}`;
    card.tag.hidden = !this.props.persistentHoverTags.value;
    if (!card.tag.hidden) setText(card.tag, cost === undefined ? name : `${name}\n${costLabel}`);
    const stateLabel = blockedLabel ?? (ready ? '就绪' : paused ? '暂停' : item.status === SidebarItemStatus.InQueue ? '排队' : item.status === SidebarItemStatus.Started ? `建造中 ${Math.floor(item.progress * 100)}%` : item.disabled ? '不可用' : '可建造');
    const frame = this.cameoRenderer.render(card.overlay, item);
    card.overlay.dataset.clockFrame = String(frame.clockFrame);
    card.overlay.dataset.statusFrame = frame.statusFrame === undefined ? '' : String(frame.statusFrame);
    card.overlay.dataset.quantityFrame = frame.quantityFrame === undefined ? '' : String(frame.quantityFrame);
    card.primary.disabled = item.disabled;
    card.primary.setAttribute('aria-label', `${name}，${costLabel}，${stateLabel}`);
    card.primary.title = blockedLabel ? `${name} · ${costLabel} · ${blockedLabel}` : `${name} · ${costLabel}`;
  }

  private activateItem(item: SidebarItem, touchDuration: number, isTouch: boolean): void {
    if (item.disabled) return;
    this.props.onSlotClick({
      target: item.target,
      button: this.props.getCancelModeActive() ? 2 : 0,
      altKey: false,
      ctrlKey: false,
      metaKey: false,
      shiftKey: false,
      isTouch,
      touchDuration,
    });
  }

  private formatTime(totalSeconds: number): string {
    const minutes = Math.floor(totalSeconds / 60);
    return `${minutes}:${String(totalSeconds % 60).padStart(2, '0')}`;
  }
}
