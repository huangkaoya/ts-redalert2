import { SidebarItem, SidebarItemStatus, SidebarModel } from './viewmodel/SidebarModel';
import type { HudViewport } from '../HudContracts';

export interface MobileHudLayoutOptions {
  cameoWidth: number;
  cameoHeight: number;
  commandButtonSize: number;
  commandClusterSize?: number;
  contentRight?: number;
  shortcutBarMode?: MobileShortcutBarMode | string | null;
}

export type HudRect = ScreenRect;

interface MobileHudLayoutGeometry {
  leftGutterWidth: number;
  actionBarHeight: number;
  shortcutBarMode: MobileShortcutBarMode;
  commandBarOrientation: 'horizontal' | 'vertical';
  expandDirection: 'right' | 'up';
  topButton: HudRect;
  modeButton: HudRect;
  quickPanel: HudRect;
  commandColumn: HudRect;
  joystickPanel: HudRect;
  expandedPanel: HudRect;
  ongoingSlots: number;
  ongoingColumns: number;
  ongoingRows: number;
  ongoingColumnGap: number;
  ongoingRowGap: number;
  commandGap: number;
  panelPadding: number;
}

export interface ClassicControlRegions {
  joystickBounds: HudRect;
  blockedHudRects: readonly HudRect[];
}

export type MobileHudLayout = MobileHudLayoutGeometry & (
  | ({ presentation: 'classic' } & ClassicControlRegions)
  | { presentation: 'portrait'; joystickBounds: HudRect }
);

export type MobileShortcutBarMode = 'bottom' | 'side';
export type MobileJoystickDisplayMode = 'full' | 'joystick-only';

export const MOBILE_SHORTCUT_BAR_MODE_PREF_KEY = 'ra2web.mobileShortcutBar.mode';
export const DEFAULT_MOBILE_SHORTCUT_BAR_MODE: MobileShortcutBarMode = 'bottom';
export const MOBILE_JOYSTICK_DISPLAY_MODE_PREF_KEY = 'ra2web.mobileJoystick.displayMode';
export const DEFAULT_MOBILE_JOYSTICK_DISPLAY_MODE: MobileJoystickDisplayMode = 'full';

const ONGOING_STATUSES = new Set<SidebarItemStatus>([
  SidebarItemStatus.InQueue,
  SidebarItemStatus.Started,
  SidebarItemStatus.OnHold,
  SidebarItemStatus.Ready,
]);

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function normalizeMobileShortcutBarMode(value: unknown): MobileShortcutBarMode {
  return value === 'side' ? 'side' : DEFAULT_MOBILE_SHORTCUT_BAR_MODE;
}

export function readMobileShortcutBarMode(storage?: {
  getItem?: (key: string) => string | null | undefined;
}): MobileShortcutBarMode {
  try {
    return normalizeMobileShortcutBarMode(
      storage?.getItem?.(MOBILE_SHORTCUT_BAR_MODE_PREF_KEY) ??
        window.localStorage?.getItem?.(MOBILE_SHORTCUT_BAR_MODE_PREF_KEY),
    );
  } catch (_error) {
    return DEFAULT_MOBILE_SHORTCUT_BAR_MODE;
  }
}

export function normalizeMobileJoystickDisplayMode(value: unknown): MobileJoystickDisplayMode {
  return value === 'joystick-only' ? 'joystick-only' : DEFAULT_MOBILE_JOYSTICK_DISPLAY_MODE;
}

export function readMobileJoystickDisplayMode(storage?: {
  getItem?: (key: string) => string | null | undefined;
}): MobileJoystickDisplayMode {
  try {
    return normalizeMobileJoystickDisplayMode(
      storage?.getItem?.(MOBILE_JOYSTICK_DISPLAY_MODE_PREF_KEY) ??
        window.localStorage?.getItem?.(MOBILE_JOYSTICK_DISPLAY_MODE_PREF_KEY),
    );
  } catch (_error) {
    return DEFAULT_MOBILE_JOYSTICK_DISPLAY_MODE;
  }
}

export function writeMobileJoystickDisplayMode(
  mode: MobileJoystickDisplayMode,
  storage?: { setItem?: (key: string, value: string) => unknown },
): void {
  try {
    const normalized = normalizeMobileJoystickDisplayMode(mode);
    if (storage?.setItem) storage.setItem(MOBILE_JOYSTICK_DISPLAY_MODE_PREF_KEY, normalized);
    else window.localStorage?.setItem?.(MOBILE_JOYSTICK_DISPLAY_MODE_PREF_KEY, normalized);
  } catch (_error) {}
}

export function isMobileLikeHudDevice(): boolean {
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

export function shouldUseMobileHudLayout(viewport: HudViewport): boolean {
  return isMobileLikeHudDevice() && viewport.width > 0 && viewport.height > 0;
}

export function getMobileExpandIconRotation(direction: MobileHudLayout['expandDirection']): number {
  return direction === 'right' ? Math.PI / 2 : 0;
}

export function isPortraitHudViewport(viewport: HudViewport): boolean {
  return viewport.height > viewport.width;
}

export function createPortraitHudLayout(viewport: HudViewport): MobileHudLayout {
  const shortcutHeight = 100;
  const actionBarHeight = shortcutHeight;
  const actionBarY = viewport.y + viewport.height - actionBarHeight;
  const drawerHeight = viewport.width < 340 ? 300 : clamp(viewport.height * 0.36, 268, 300);
  const buildButton = { x: viewport.x + viewport.width - 48, y: actionBarY + 4, width: 44, height: 44 };
  const toolsButton = { ...buildButton, y: actionBarY + 52 };
  return {
    presentation: 'portrait',
    leftGutterWidth: 0,
    actionBarHeight,
    shortcutBarMode: 'bottom',
    commandBarOrientation: 'horizontal',
    expandDirection: 'up',
    topButton: buildButton,
    modeButton: toolsButton,
    quickPanel: { x: viewport.x, y: actionBarY, width: viewport.width, height: shortcutHeight },
    commandColumn: { x: viewport.x, y: actionBarY, width: viewport.width, height: shortcutHeight },
    joystickPanel: { x: viewport.x + 16, y: actionBarY - 126, width: 106, height: 106 },
    joystickBounds: { x: viewport.x + 8, y: viewport.y + 64, width: viewport.width - 16, height: actionBarY - viewport.y - 72 },
    expandedPanel: { x: viewport.x, y: actionBarY - drawerHeight, width: viewport.width - 156, height: drawerHeight },
    ongoingSlots: 8,
    ongoingColumns: 4,
    ongoingRows: 2,
    ongoingColumnGap: 8,
    ongoingRowGap: 8,
    commandGap: 0,
    panelPadding: 8,
  };
}

export function createMobileHudLayout(
  viewport: HudViewport,
  options: MobileHudLayoutOptions,
): MobileHudLayout {
  const shortcutBarMode = normalizeMobileShortcutBarMode(options.shortcutBarMode);
  const sideMode = shortcutBarMode === 'side';
  const panelPadding = 4;
  const topInset = 4;
  const buttonExtent = Math.max(32, Math.ceil(options.commandButtonSize));
  const topButtonWidth = clamp(
    Math.max(buttonExtent, Math.ceil(options.cameoWidth)) + panelPadding * 2,
    42,
    72,
  );
  const commandClusterSize = Math.max(0, Math.ceil(options.commandClusterSize ?? 298));
  const contentRight = clamp(
    options.contentRight ?? viewport.x + viewport.width,
    viewport.x,
    viewport.x + viewport.width,
  );
  const panelGap = 4;
  const bottomBarHeight = clamp(buttonExtent + panelPadding * 2, 44, 56);
  const bottomControlWidth = 44;
  const commandColumnWidth = sideMode ? topButtonWidth : bottomControlWidth;
  const actionBarHeight = sideMode ? 0 : bottomBarHeight;
  const joystickPanelWidth = clamp(
    commandClusterSize + panelPadding * 2 + 16,
    commandClusterSize,
    Math.max(commandClusterSize, Math.min(360, Math.floor(viewport.width * 0.4))),
  );
  const controlButtonHeight = bottomBarHeight;
  const ongoingColumnGap = 3;
  const ongoingRowGap = 2;
  const slotWidth = Math.max(1, options.cameoWidth);
  const slotHeight = Math.max(1, options.cameoHeight);
  const wideBottomControls =
    contentRight - viewport.x >= bottomControlWidth * 2 + panelGap * 2 + buttonExtent * 2 + 3;
  const bottomControlGap = wideBottomControls ? panelGap : 0;
  const commandGap = sideMode || wideBottomControls ? 3 : 0;
  const common = (ongoingColumns: number, ongoingRows: number) => ({
    ongoingSlots: ongoingColumns * ongoingRows,
    ongoingColumns,
    ongoingRows,
    ongoingColumnGap,
    ongoingRowGap,
    commandGap,
    panelPadding,
  });

  if (sideMode) {
    const topButton = {
      x: viewport.x,
      y: viewport.y + Math.max(topInset, viewport.height - controlButtonHeight),
      width: commandColumnWidth,
      height: controlButtonHeight,
    };
    const modeButton = {
      x: viewport.x,
      y: Math.max(viewport.y + topInset, topButton.y - panelGap - controlButtonHeight),
      width: commandColumnWidth,
      height: controlButtonHeight,
    };
    const commandColumnBottom = Math.max(viewport.y + topInset, modeButton.y - panelGap);
    const quickPanelHeight = Math.max(0, viewport.y + viewport.height - (viewport.y + topInset));
    const expandedPanelX = topButton.x + topButton.width + panelGap;
    const expandedAvailableWidth = Math.max(1, contentRight - expandedPanelX);
    const ongoingColumns = clamp(
      Math.floor(
        (expandedAvailableWidth - panelPadding * 2 + ongoingColumnGap) /
          (slotWidth + ongoingColumnGap),
      ),
      1,
      6,
    );
    const ongoingRows = 1;
    const expandedWidth = Math.min(
      expandedAvailableWidth,
      slotWidth * ongoingColumns + ongoingColumnGap * Math.max(0, ongoingColumns - 1) + panelPadding * 2,
    );
    const expandedHeight = slotHeight + panelPadding * 2;
    const expandedPanel = {
      x: expandedPanelX,
      y: Math.max(viewport.y + topInset, topButton.y + topButton.height - expandedHeight),
      width: expandedWidth,
      height: expandedHeight,
    };
    const quickPanel = {
      x: viewport.x,
      y: viewport.y + topInset,
      width: commandColumnWidth,
      height: quickPanelHeight,
    };
    const joystickPanel = {
      x: viewport.x + commandColumnWidth + panelGap,
      y: viewport.y + topInset,
      width: joystickPanelWidth,
      height: Math.max(0, expandedPanel.y - panelGap - (viewport.y + topInset)),
    };
    return {
      presentation: 'classic',
      leftGutterWidth: commandColumnWidth,
      actionBarHeight,
      shortcutBarMode,
      commandBarOrientation: 'vertical',
      expandDirection: 'right',
      topButton,
      modeButton,
      quickPanel,
      commandColumn: {
        x: viewport.x,
        y: viewport.y + topInset,
        width: commandColumnWidth,
        height: Math.max(0, commandColumnBottom - (viewport.y + topInset)),
      },
      joystickPanel,
      expandedPanel,
      ...classicControlRegions(viewport, contentRight, joystickPanel, expandedPanel, quickPanel),
      ...common(ongoingColumns, ongoingRows),
    };
  }

  const joystickPanelHeight = clamp(
    commandClusterSize + panelPadding * 2,
    commandClusterSize,
    Math.max(commandClusterSize, viewport.height - actionBarHeight - topInset),
  );
  const joystickPanelY = viewport.y + Math.max(
    topInset,
    viewport.height - actionBarHeight - joystickPanelHeight - panelGap,
  );
  const commandBarY = viewport.y + viewport.height - actionBarHeight;
  const topButton = {
    x: viewport.x,
    y: commandBarY,
    width: commandColumnWidth,
    height: actionBarHeight,
  };
  const modeButton = {
    x: topButton.x + topButton.width + bottomControlGap,
    y: commandBarY,
    width: commandColumnWidth,
    height: actionBarHeight,
  };
  const commandColumnX = modeButton.x + modeButton.width + bottomControlGap;
  const ongoingColumns = 1;
  const availableExpandedHeight = Math.max(
    slotHeight + panelPadding * 2,
    commandBarY - panelGap - (viewport.y + topInset),
  );
  const ongoingRows = clamp(
    Math.floor(
      (availableExpandedHeight - panelPadding * 2 + ongoingRowGap) /
        (slotHeight + ongoingRowGap),
    ),
    1,
    6,
  );
  const expandedWidth = slotWidth + panelPadding * 2;
  const expandedHeight =
    slotHeight * ongoingRows + ongoingRowGap * Math.max(0, ongoingRows - 1) + panelPadding * 2;

  const quickPanel = {
    x: viewport.x,
    y: commandBarY,
    width: Math.max(0, contentRight - viewport.x),
    height: actionBarHeight,
  };
  const expandedPanel = {
    x: topButton.x,
    y: Math.max(viewport.y + topInset, commandBarY - panelGap - expandedHeight),
    width: expandedWidth,
    height: expandedHeight,
  };
  const joystickPanel = {
    x: topButton.x + expandedWidth + panelGap,
    y: joystickPanelY,
    width: joystickPanelWidth,
    height: joystickPanelHeight,
  };
  return {
    presentation: 'classic',
    leftGutterWidth: 0,
    actionBarHeight,
    shortcutBarMode,
    commandBarOrientation: 'horizontal',
    expandDirection: 'up',
    topButton,
    modeButton,
    quickPanel,
    commandColumn: {
      x: commandColumnX,
      y: commandBarY,
      width: Math.max(0, contentRight - commandColumnX),
      height: actionBarHeight,
    },
    joystickPanel,
    expandedPanel,
    ...classicControlRegions(viewport, contentRight, {
      ...joystickPanel,
      y: viewport.y + topInset,
      height: Math.max(0, commandBarY - panelGap - viewport.y - topInset),
    }, expandedPanel, quickPanel),
    ...common(ongoingColumns, ongoingRows),
  };
}

function classicControlRegions(
  viewport: HudViewport,
  contentRight: number,
  available: HudRect,
  expandedPanel: HudRect,
  quickPanel: HudRect,
): ClassicControlRegions {
  return {
    joystickBounds: {
      ...available,
      width: Math.max(0, contentRight - available.x),
    },
    // Reserve production space in both states so expanding it never moves a
    // control under an active finger. These also protect canvas HUD hit tests.
    blockedHudRects: [quickPanel, expandedPanel, {
      x: contentRight,
      y: viewport.y,
      width: viewport.x + viewport.width - contentRight,
      height: viewport.height,
    }],
  };
}

export function collectOngoingSidebarItems(sidebarModel: SidebarModel): SidebarItem[] {
  const items: SidebarItem[] = [];
  const seen = new Set<SidebarItem>();
  for (const tab of sidebarModel.tabs) {
    for (const item of tab.items) {
      if (!ONGOING_STATUSES.has(item.status) || seen.has(item)) {
        continue;
      }
      seen.add(item);
      items.push(item);
    }
  }
  return items;
}
