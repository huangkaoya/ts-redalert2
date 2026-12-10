import { SideType } from '../../../../../game/SideType';
import { HtmlContainer } from '../../../../HtmlContainer';
import { UiObject } from '../../../../UiObject';
import { UiComponent } from '../../../../jsx/UiComponent';
import type { MobileHudLayout } from './MobileHudLayout';
import { PortraitShortcutGestures } from './PortraitShortcuts';
import { commandButtonConfigs } from './commandBar/commandButtonConfigs';
import buildExpandIcon from '../../../../../../resources/mobile-hud/portrait-build-expand.png';
import buildCollapseIcon from '../../../../../../resources/mobile-hud/portrait-build-collapse.png';
import {
  createLandscapeShortcutCatalog, defaultLandscapeJoystickShortcuts, defaultLandscapeShortcuts,
  landscapeJoystickShortcutLabels, readLandscapeJoystickShortcuts, readLandscapeShortcuts,
  writeLandscapeJoystickShortcuts, writeLandscapeShortcuts,
  type LandscapeCommandBarButton, type LandscapeJoystickShortcutKey,
  type LandscapeShortcutAction, type LandscapeShortcutDefinition, type LandscapeShortcutProfile, type LandscapeShortcutId,
} from './LandscapeShortcuts';
import './LandscapeBattleHud.css';

export interface LandscapeBattleHudProps {
  viewport: ScreenRect;
  layout: MobileHudLayout;
  contentRight: number;
  sideType: SideType;
  strings: StringLookup;
  profile: LandscapeShortcutProfile;
  availableCommandBarButtons: readonly LandscapeCommandBarButton[];
  defaultCommandBarButtons: readonly LandscapeCommandBarButton[];
  productionExpanded: boolean;
  onProductionToggle(): void;
  /** One original SHP frame, converted with the original sidebar palette. */
  getCommandBarImage(button: LandscapeCommandBarButton): HTMLCanvasElement;
  onShortcut(action: LandscapeShortcutAction): void;
  onJoystickShortcutsChange(keys: readonly LandscapeJoystickShortcutKey[]): void;
  getJoystickAdjustmentSize(): number;
  getJoystickAdjustmentEditing?(): boolean;
  onJoystickAdjustmentStart(): boolean;
  onJoystickAdjustmentSizeChange(size: number): void;
  onJoystickAdjustmentReset(): void;
  onJoystickAdjustmentFinish(save: boolean): void;
  onOverlayChange(open: boolean): void;
}

function element<Tag extends keyof HTMLElementTagNameMap>(tag: Tag, className: string): HTMLElementTagNameMap[Tag] {
  const result = document.createElement(tag);
  result.className = className;
  return result;
}

export class LandscapeBattleHud extends UiComponent<LandscapeBattleHudProps, UiObject> {
  private declare root: HTMLDivElement;
  private declare strip: HTMLDivElement;
  private declare settingsButton: HTMLButtonElement;
  private declare productionToggle: HTMLButtonElement;
  private declare productionToggleIcon: HTMLImageElement;
  private declare overlay: HTMLDivElement;
  private declare editorScroll: HTMLDivElement;
  private declare shortcutList: HTMLDivElement;
  private declare joystickList: HTMLDivElement;
  private declare catalog: LandscapeShortcutDefinition[];
  private declare shortcuts: LandscapeShortcutId[];
  private declare joystickShortcuts: LandscapeJoystickShortcutKey[];
  private declare images: Map<LandscapeCommandBarButton, string>;
  private declare barGestures: PortraitShortcutGestures;
  private declare editorGestures: PortraitShortcutGestures;
  private declare editorOpen: boolean;
  private declare visible: boolean;
  private declare menuOpen: boolean;
  private declare overlayReported: boolean;
  private declare joystickAdjusting: boolean;
  private declare adjustmentEntry: HTMLButtonElement;
  private declare adjustmentToolbar: HTMLElement;
  private declare adjustmentSize: HTMLInputElement;
  private declare adjustmentSizeValue: HTMLOutputElement;

  createUiObject(): UiObject {
    if (this.props.layout.presentation !== 'classic') throw new Error('Landscape HUD requires a classic mobile layout');
    this.catalog = createLandscapeShortcutCatalog(this.props.profile, this.props.availableCommandBarButtons);
    this.shortcuts = readLandscapeShortcuts(localStorage, this.props.profile, this.catalog, this.props.defaultCommandBarButtons);
    this.joystickShortcuts = readLandscapeJoystickShortcuts(localStorage);
    this.images = new Map();
    this.editorOpen = false;
    this.visible = true;
    this.menuOpen = false;
    this.overlayReported = false;
    this.joystickAdjusting = false;
    this.root = element('div', 'ra2web-landscape-battle-hud');
    this.root.dataset.side = this.props.sideType === SideType.GDI ? 'allied' : 'soviet';
    this.root.dataset.profile = this.props.profile;
    this.root.dataset.orientation = this.props.layout.commandBarOrientation;
    this.root.setAttribute('aria-label', '横屏战斗快捷操作');
    for (const type of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'mousedown', 'mouseup', 'touchstart', 'touchmove', 'touchend', 'touchcancel', 'click']) {
      this.root.addEventListener(type, (event) => event.stopPropagation());
    }
    this.root.addEventListener('contextmenu', (event) => event.preventDefault());
    this.buildProductionToggle();
    this.buildBar();
    this.buildEditor();
    this.buildAdjustmentToolbar();
    this.renderBar();
    this.renderEditor();
    const html = new HtmlContainer();
    html.setElement(this.root);
    html.setSize(this.props.viewport.width, this.props.viewport.height);
    const object = new UiObject(new THREE.Object3D(), html);
    object.setPosition(this.props.viewport.x, this.props.viewport.y);
    object.setZIndex(65);
    return object;
  }

  private button(label: string, action: string, activate: () => void): HTMLButtonElement {
    const button = element('button', 'landscape-hud-button');
    button.type = 'button';
    button.textContent = label;
    button.dataset.landscapeAction = action;
    button.addEventListener('click', activate);
    return button;
  }

  private setRect(target: HTMLElement, rect: ScreenRect): void {
    target.style.left = `${rect.x - this.props.viewport.x}px`;
    target.style.top = `${rect.y - this.props.viewport.y}px`;
    target.style.width = `${rect.width}px`;
    target.style.height = `${rect.height}px`;
  }

  private buildBar(): void {
    const bar = element('nav', 'landscape-hud-bar');
    bar.setAttribute('aria-label', '可自定义快捷操作');
    this.setRect(bar, this.props.layout.commandColumn);
    this.strip = element('div', 'landscape-hud-shortcuts');
    this.strip.dataset.landscapeScroll = 'shortcuts';
    this.barGestures = new PortraitShortcutGestures(this.strip, 'button[data-landscape-shortcut]',
      this.props.layout.commandBarOrientation === 'horizontal' ? 'x' : 'y');
    this.settingsButton = this.button('⚙', 'settings', () => this.setEditorOpen(!this.editorOpen));
    this.settingsButton.classList.add('landscape-hud-settings');
    this.settingsButton.setAttribute('aria-label', '快捷设置');
    this.settingsButton.title = '快捷设置';
    this.settingsButton.setAttribute('aria-expanded', 'false');
    bar.append(this.strip, this.settingsButton);
    this.root.append(bar);
  }

  private buildProductionToggle(): void {
    this.productionToggle = this.button('', 'production-toggle', () => { if (!this.joystickAdjusting) this.props.onProductionToggle(); });
    this.productionToggle.classList.add('landscape-hud-production-toggle');
    this.productionToggle.dataset.expandDirection = this.props.layout.expandDirection;
    this.setRect(this.productionToggle, this.props.layout.topButton);
    this.productionToggleIcon = element('img', 'landscape-hud-production-toggle-image');
    this.productionToggleIcon.alt = '';
    this.productionToggleIcon.draggable = false;
    if (this.props.layout.expandDirection === 'right') this.productionToggleIcon.style.transform = 'rotate(90deg)';
    this.productionToggle.append(this.productionToggleIcon);
    this.setProductionExpanded(this.props.productionExpanded);
    this.root.append(this.productionToggle);
  }

  setProductionExpanded(expanded: boolean): void {
    const label = expanded ? '收起快捷建造栏' : '展开快捷建造栏';
    this.productionToggle.setAttribute('aria-expanded', String(expanded));
    this.productionToggle.setAttribute('aria-label', label);
    this.productionToggle.title = label;
    this.productionToggleIcon.src = expanded ? buildCollapseIcon : buildExpandIcon;
  }

  private buildEditor(): void {
    const { viewport, layout, contentRight } = this.props;
    const left = layout.commandBarOrientation === 'horizontal'
      ? layout.expandedPanel.x + layout.expandedPanel.width + 4
      : viewport.x + layout.leftGutterWidth + 4;
    const bottom = layout.commandBarOrientation === 'vertical'
      ? layout.expandedPanel.y - 4
      : viewport.y + viewport.height - layout.actionBarHeight;
    const bounds = { x: left, y: viewport.y, width: contentRight - left, height: bottom - viewport.y };
    if (bounds.width <= 0 || bounds.height <= 0) throw new Error('Landscape settings require a positive battlefield area');
    this.overlay = element('div', 'landscape-hud-editor-overlay');
    this.overlay.hidden = true;
    this.setRect(this.overlay, bounds);
    const panel = element('section', 'landscape-hud-editor');
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-label', '快捷设置');
    const heading = element('header', 'landscape-hud-editor-heading');
    const title = element('strong', 'landscape-hud-editor-title');
    title.textContent = '快捷设置';
    const close = this.button('关闭', 'close-settings', () => this.closeEditor());
    close.setAttribute('aria-label', '关闭快捷设置');
    heading.append(title, close);
    this.editorScroll = element('div', 'landscape-hud-editor-scroll');
    this.editorScroll.dataset.landscapeScroll = 'editor';
    this.editorGestures = new PortraitShortcutGestures(this.editorScroll, 'button', 'y');
    this.shortcutList = element('div', 'landscape-hud-editor-list');
    this.shortcutList.dataset.landscapeEditor = 'bar';
    this.joystickList = element('div', 'landscape-hud-editor-list');
    this.joystickList.dataset.landscapeEditor = 'joystick';
    this.adjustmentEntry = this.button('调整摇杆位置', 'adjust-joystick', () => this.startJoystickAdjustment());
    this.adjustmentEntry.classList.add('landscape-hud-adjustment-entry');
    this.adjustmentEntry.hidden = this.props.profile !== 'combatant';
    this.editorScroll.append(this.adjustmentEntry, this.shortcutList, this.joystickList);
    panel.append(heading, this.editorScroll);
    this.overlay.append(panel);
    this.root.append(this.overlay);
  }

  private buildAdjustmentToolbar(): void {
    this.adjustmentToolbar = element('section', 'landscape-hud-adjustment');
    this.adjustmentToolbar.hidden = true;
    this.adjustmentToolbar.setAttribute('role', 'region');
    this.adjustmentToolbar.setAttribute('aria-label', '调整摇杆位置和大小');
    const width = Math.min(340, Math.max(1, this.props.contentRight - this.props.viewport.x - 16));
    this.adjustmentToolbar.style.left = `${Math.max(8, this.props.contentRight - this.props.viewport.x - width - 8)}px`;
    this.adjustmentToolbar.style.top = '8px';
    this.adjustmentToolbar.style.width = `${width}px`;
    const heading = element('strong', 'landscape-hud-adjustment-title');
    heading.textContent = '拖动摇杆区域调整位置';
    const sizing = element('label', 'landscape-hud-adjustment-sizing');
    const label = element('span', 'landscape-hud-adjustment-size-label');
    label.textContent = '大小';
    this.adjustmentSize = element('input', 'landscape-hud-adjustment-size');
    this.adjustmentSize.type = 'range';
    this.adjustmentSize.min = '60';
    this.adjustmentSize.max = '150';
    this.adjustmentSize.step = '5';
    this.adjustmentSize.setAttribute('aria-label', '摇杆大小');
    this.adjustmentSizeValue = element('output', 'landscape-hud-adjustment-size-value');
    this.adjustmentSize.addEventListener('input', () => {
      if (!this.joystickAdjusting) return;
      const size = Number(this.adjustmentSize.value) / 100;
      if (!Number.isFinite(size)) return;
      this.props.onJoystickAdjustmentSizeChange(Math.max(0.6, Math.min(1.5, size)));
      this.syncJoystickAdjustmentSize();
    });
    sizing.append(label, this.adjustmentSize, this.adjustmentSizeValue);
    const actions = element('div', 'landscape-hud-adjustment-actions');
    actions.append(
      this.button('恢复默认', 'reset-joystick-adjustment', () => {
        if (!this.joystickAdjusting) return;
        this.props.onJoystickAdjustmentReset();
        this.syncJoystickAdjustmentSize();
      }),
      this.button('取消', 'cancel-joystick-adjustment', () => this.finishJoystickAdjustment(false)),
      this.button('保存', 'save-joystick-adjustment', () => this.finishJoystickAdjustment(true)),
    );
    const hint = element('small', 'landscape-hud-adjustment-hint');
    hint.textContent = '超出可用区域时自动适配';
    this.adjustmentToolbar.append(heading, sizing, hint, actions);
    this.root.append(this.adjustmentToolbar);
  }

  private syncJoystickAdjustmentSize(): void {
    const size = this.props.getJoystickAdjustmentSize();
    const percent = Math.round(size * 100);
    this.adjustmentSize.value = String(percent);
    this.adjustmentSizeValue.value = `${percent}%`;
    this.adjustmentSizeValue.textContent = `${percent}%`;
  }

  private startJoystickAdjustment(): void {
    if (this.props.profile !== 'combatant' || !this.visible || this.menuOpen || this.joystickAdjusting) return;
    // Close the blocking settings overlay before the joystick starts its own
    // editing mode, which blocks battle commands while still allowing dragging.
    this.setEditorOpen(false);
    if (!this.props.onJoystickAdjustmentStart()) {
      this.setEditorOpen(true);
      return;
    }
    this.joystickAdjusting = true;
    this.syncJoystickAdjustmentSize();
    this.updateJoystickAdjustmentUi();
  }

  private finishJoystickAdjustment(save: boolean): void {
    if (!this.joystickAdjusting) return;
    this.props.onJoystickAdjustmentFinish(save);
    this.joystickAdjusting = false;
    this.updateJoystickAdjustmentUi();
  }

  private updateJoystickAdjustmentUi(): void {
    this.adjustmentToolbar.hidden = !this.joystickAdjusting;
    this.root.dataset.joystickAdjusting = String(this.joystickAdjusting);
    this.strip.inert = this.editorOpen || this.joystickAdjusting;
    this.settingsButton.disabled = this.joystickAdjusting;
    this.productionToggle.disabled = this.joystickAdjusting;
  }

  onFrame(): void {
    if (this.joystickAdjusting && this.props.getJoystickAdjustmentEditing?.() === false)
      this.finishJoystickAdjustment(false);
  }

  private definition(id: LandscapeShortcutId): LandscapeShortcutDefinition {
    const entry = this.catalog.find((definition) => definition.id === id);
    if (!entry) throw new Error(`Unknown landscape shortcut: ${id}`);
    return entry;
  }

  private renderBar(): void {
    this.barGestures.cancel();
    this.strip.replaceChildren(...this.shortcuts.map((id) => {
      const definition = this.definition(id);
      const button = this.button('', 'shortcut', () => { if (!this.joystickAdjusting) this.props.onShortcut(definition.action); });
      button.classList.add('landscape-hud-shortcut');
      button.dataset.landscapeShortcut = id;
      button.title = definition.label;
      button.setAttribute('aria-label', definition.label);
      if (definition.action.kind === 'command-bar') {
        const type = definition.action.button;
        let source = this.images.get(type);
        if (source === undefined) {
          source = this.props.getCommandBarImage(type).toDataURL('image/png');
          this.images.set(type, source);
        }
        const image = element('img', 'landscape-hud-command-image');
        image.src = source;
        image.alt = '';
        image.draggable = false;
        const config = commandButtonConfigs.find((entry) => entry.type === type);
        if (!config) throw new Error(`Missing original command button: ${type}`);
        image.dataset.source = config.icon;
        button.title = config.tooltip(this.props.strings);
        button.append(image);
      } else button.textContent = definition.caption;
      return button;
    }));
    this.barGestures.syncScrollPosition();
  }

  private renderList<Key extends string>(
    container: HTMLElement, title: string, keys: readonly Key[],
    choices: readonly Key[], label: (key: Key) => string, save: (keys: Key[]) => void,
    reset: () => void,
  ): void {
    const heading = element('h3', 'landscape-hud-section-title');
    heading.textContent = title;
    const restore = this.button('恢复默认', 'reset', reset);
    restore.setAttribute('aria-label', `${title}：恢复默认`);
    const rows = keys.map((key, index) => {
      const row = element('div', 'landscape-hud-editor-row');
      row.dataset.shortcutId = key;
      const name = element('span', 'landscape-hud-editor-name');
      name.textContent = `${index + 1}. ${label(key)}`;
      const actions = element('div', 'landscape-hud-editor-actions');
      const move = (offset: -1 | 1): void => {
        const next = [...keys];
        next.splice(index, 1);
        next.splice(index + offset, 0, key);
        save(next);
      };
      const up = this.button('上移', 'move-up', () => move(-1));
      const down = this.button('下移', 'move-down', () => move(1));
      const remove = this.button('移除', 'remove', () => save(keys.filter((entry) => entry !== key)));
      up.disabled = index === 0;
      down.disabled = index === keys.length - 1;
      for (const button of [up, down, remove]) button.setAttribute('aria-label', `${label(key)}：${button.textContent}`);
      actions.append(up, down, remove);
      row.append(name, actions);
      return row;
    });
    const available = choices.filter((key) => !keys.includes(key)).map((key) => {
      const button = this.button(`＋ ${label(key)}`, 'add', () => save([...keys, key]));
      button.dataset.shortcutId = key;
      button.setAttribute('aria-label', `${title}：添加${label(key)}`);
      return button;
    });
    container.replaceChildren(heading, restore, ...rows, ...available);
  }

  private renderEditor(): void {
    this.editorGestures.cancel();
    this.renderList(this.shortcutList, '快捷操作', this.shortcuts, this.catalog.map(({ id }) => id),
      (id) => this.definition(id).label, (keys) => this.saveBar(keys),
      () => this.saveBar(defaultLandscapeShortcuts(this.props.defaultCommandBarButtons, this.catalog)));
    this.joystickList.hidden = this.props.profile !== 'combatant';
    if (this.props.profile === 'combatant') {
      this.renderList(this.joystickList, '摇杆按键', this.joystickShortcuts, defaultLandscapeJoystickShortcuts,
        (key) => landscapeJoystickShortcutLabels[key], (keys) => this.saveJoystick(keys),
        () => this.saveJoystick([...defaultLandscapeJoystickShortcuts]));
    }
    this.editorGestures.syncScrollPosition();
  }

  private saveBar(keys: LandscapeShortcutId[]): void {
    writeLandscapeShortcuts(localStorage, this.props.profile, keys, this.catalog);
    this.shortcuts = keys;
    this.renderBar();
    this.renderEditor();
  }

  private saveJoystick(keys: LandscapeJoystickShortcutKey[]): void {
    writeLandscapeJoystickShortcuts(localStorage, keys);
    this.joystickShortcuts = keys;
    this.props.onJoystickShortcutsChange(keys);
    this.renderEditor();
  }

  private setEditorOpen(open: boolean): void {
    this.editorOpen = open;
    this.overlay.hidden = !open;
    this.strip.inert = open || this.joystickAdjusting;
    this.settingsButton.setAttribute('aria-expanded', String(open));
    this.barGestures.cancel();
    this.editorGestures.cancel();
    if (open) this.editorGestures.syncScrollPosition();
    this.reportOverlay();
  }

  /** Visible, clipped toolbar targets in the renderer's logical coordinates. */
  getShortcutButtonRects(): ScreenRect[] {
    if (!this.visible || this.menuOpen || this.editorOpen || this.joystickAdjusting || !this.root.isConnected) return [];
    const root = this.root.getBoundingClientRect();
    const strip = this.strip.getBoundingClientRect();
    const scaleX = root.width / this.props.viewport.width;
    const scaleY = root.height / this.props.viewport.height;
    return Array.from(this.strip.querySelectorAll<HTMLButtonElement>('button[data-landscape-shortcut]')).flatMap((button) => {
      const rect = button.getBoundingClientRect();
      const left = Math.max(rect.left, strip.left), top = Math.max(rect.top, strip.top);
      const right = Math.min(rect.right, strip.right), bottom = Math.min(rect.bottom, strip.bottom);
      if (right <= left || bottom <= top) return [];
      return [{ x: this.props.viewport.x + (left - root.left) / scaleX,
        y: this.props.viewport.y + (top - root.top) / scaleY,
        width: (right - left) / scaleX, height: (bottom - top) / scaleY }];
    });
  }

  closeEditor(): void { this.finishJoystickAdjustment(false); this.setEditorOpen(false); }
  hide(): void { this.finishJoystickAdjustment(false); this.visible = false; this.updateVisibility(); }
  show(): void { this.visible = true; this.updateVisibility(); }
  setMenuOpen(open: boolean): void { if (open) this.finishJoystickAdjustment(false); this.menuOpen = open; this.updateVisibility(); }
  getOverlayOpen(): boolean { return this.editorOpen && this.visible && !this.menuOpen; }

  private reportOverlay(): void {
    const open = this.getOverlayOpen();
    if (open === this.overlayReported) return;
    this.overlayReported = open;
    this.props.onOverlayChange(open);
  }

  private updateVisibility(): void {
    if (!this.visible || this.menuOpen) {
      this.barGestures.cancel();
      this.editorGestures.cancel();
    }
    this.getUiObject().setVisible(this.visible && !this.menuOpen);
    this.reportOverlay();
  }

  onDispose(): void {
    this.finishJoystickAdjustment(false);
    this.barGestures.dispose();
    this.editorGestures.dispose();
    if (this.overlayReported) this.props.onOverlayChange(false);
  }
}
