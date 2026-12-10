import { KeyCommandType, type KeyCommandTypeValue } from '../../worldInteraction/keyboard/KeyCommandType';

export const portraitCommands = [
  { command: KeyCommandType.DeployObject, label: '部署', caption: '展', icon: '▣' },
  { command: KeyCommandType.StopObject, label: '停止', caption: '停', icon: '■' },
  { command: KeyCommandType.GuardObject, label: '警戒', caption: '守', icon: '◇' },
  { command: KeyCommandType.ScatterObject, label: '散开', caption: '散', icon: '↗' },
  { command: KeyCommandType.CenterBase, label: '基地', caption: '基', icon: '⌂' },
  { command: KeyCommandType.TypeSelect, label: '同类', caption: '同', icon: '▤' },
  { command: KeyCommandType.CombatantSelect, label: '全军', caption: '军', icon: '▦' },
  { command: KeyCommandType.NextObject, label: '下一单位', caption: '下', icon: '›' },
  { command: KeyCommandType.CenterOnRadarEvent, label: '最新事件', caption: '报', icon: '◎' },
  { command: KeyCommandType.TogglePersistentTags, label: '名称价格', caption: '视', icon: 'Aa' },
  { command: KeyCommandType.TeamSelect_1, label: '编队 1', caption: '1', icon: '1' },
  { command: KeyCommandType.TeamSelect_2, label: '编队 2', caption: '2', icon: '2' },
  { command: KeyCommandType.TeamCreate_1, label: '设编队 1', caption: '+1', icon: '+1' },
  { command: KeyCommandType.TeamCreate_2, label: '设编队 2', caption: '+2', icon: '+2' },
] as const satisfies ReadonlyArray<{ command: KeyCommandTypeValue; label: string; caption: string; icon: string }>;

export type PortraitShortcutCommand = typeof portraitCommands[number]['command'];
export const PORTRAIT_SHORTCUTS_STORAGE_KEY = 'ra2web.portraitShortcuts.v2';
const LEGACY_PORTRAIT_SHORTCUTS_STORAGE_KEY = 'ra2web.portraitShortcuts.v1';
export const defaultPortraitShortcuts: readonly PortraitShortcutCommand[] = [
  KeyCommandType.DeployObject, KeyCommandType.StopObject, KeyCommandType.CenterBase,
  KeyCommandType.TypeSelect, KeyCommandType.CombatantSelect,
  KeyCommandType.GuardObject, KeyCommandType.ScatterObject, KeyCommandType.NextObject,
  KeyCommandType.CenterOnRadarEvent, KeyCommandType.TogglePersistentTags,
];

export function isPortraitShortcutCommand(value: unknown): value is PortraitShortcutCommand {
  return portraitCommands.some((entry) => entry.command === value);
}

export function readPortraitShortcuts(storage: Pick<Storage, 'getItem'>): PortraitShortcutCommand[] {
  const current = storage.getItem(PORTRAIT_SHORTCUTS_STORAGE_KEY);
  const saved = current ?? storage.getItem(LEGACY_PORTRAIT_SHORTCUTS_STORAGE_KEY);
  if (saved === null) return [...defaultPortraitShortcuts];
  const value: unknown = JSON.parse(saved);
  if (!Array.isArray(value) || !value.every(isPortraitShortcutCommand) || new Set(value).size !== value.length) {
    throw new Error('Invalid portrait shortcut preferences');
  }
  // Upgrade the previous default row; retain explicitly customized arrangements.
  if (current === null && value.length === 5 && value.every((command, index) => command === defaultPortraitShortcuts[index])) {
    return [...defaultPortraitShortcuts];
  }
  return value;
}

interface ShortcutGesture {
  pointerId: number;
  startTime: number;
  x: number;
  y: number;
  scrollLeft: number;
  button: HTMLButtonElement | undefined;
  cancelled: boolean;
}

/** Keeps native scrolling separate from command activation. */
export class PortraitShortcutGestures {
  private gesture: ShortcutGesture | undefined;
  private clickButton: HTMLButtonElement | undefined;
  private touchActivation: { button: HTMLButtonElement; duration: number } | undefined;
  private scrolling = false;
  private touchCount = 0;
  private frame: number | undefined;
  private lastScrollLeft = 0;
  private lastScrollEventPosition = 0;
  private lastScrollTime = 0;

  constructor(
    private readonly element: HTMLElement,
    private readonly buttonSelector = 'button[data-portrait-shortcut]',
    private readonly scrollAxis: 'x' | 'y' = 'x',
    private readonly onTouchActivate?: (button: HTMLButtonElement, duration: number) => void,
  ) {
    window.addEventListener('pointerdown', this.onPointerDown, true);
    window.addEventListener('pointermove', this.onPointerMove, true);
    window.addEventListener('pointerup', this.onPointerUp, true);
    window.addEventListener('pointercancel', this.onPointerCancel, true);
    window.addEventListener('touchstart', this.onTouchChange, { capture: true, passive: true });
    window.addEventListener('touchend', this.onTouchEnd, { capture: true, passive: false });
    window.addEventListener('touchcancel', this.onTouchCancel, { capture: true, passive: true });
    window.addEventListener('blur', this.onBlur);
    element.addEventListener('scroll', this.onScroll, { passive: true });
    element.addEventListener('click', this.onClick, true);
    element.addEventListener('keydown', this.onActivationKey);
    element.addEventListener('keyup', this.onActivationKey);
  }

  readonly cancel = (): void => {
    this.gesture = undefined;
    this.clickButton = undefined;
    this.touchActivation = undefined;
  };

  /** Call after a content/layout update has restored or clamped the scroll offset. */
  syncScrollPosition(): void {
    this.cancel();
    const position = this.scrollPosition();
    this.lastScrollLeft = position;
    this.lastScrollEventPosition = position;
    // Preserve any real scroll already in progress and its settling deadline.
  }

  private invalidate(): void {
    if (this.gesture) this.gesture.cancelled = true;
    this.clickButton = undefined;
    this.touchActivation = undefined;
  }

  dispose(): void {
    window.removeEventListener('pointerdown', this.onPointerDown, true);
    window.removeEventListener('pointermove', this.onPointerMove, true);
    window.removeEventListener('pointerup', this.onPointerUp, true);
    window.removeEventListener('pointercancel', this.onPointerCancel, true);
    window.removeEventListener('touchstart', this.onTouchChange, true);
    window.removeEventListener('touchend', this.onTouchEnd, true);
    window.removeEventListener('touchcancel', this.onTouchCancel, true);
    window.removeEventListener('blur', this.onBlur);
    this.element.removeEventListener('scroll', this.onScroll);
    this.element.removeEventListener('click', this.onClick, true);
    this.element.removeEventListener('keydown', this.onActivationKey);
    this.element.removeEventListener('keyup', this.onActivationKey);
    if (this.frame !== undefined) window.cancelAnimationFrame(this.frame);
    this.gesture = undefined;
    this.clickButton = undefined;
    this.touchActivation = undefined;
  }

  private getButton(target: EventTarget | null): HTMLButtonElement | undefined {
    if (!(target instanceof Element)) return undefined;
    const button = target.closest<HTMLButtonElement>(this.buttonSelector);
    return button && this.element.contains(button) ? button : undefined;
  }

  private readonly onPointerDown = (event: PointerEvent): void => {
    if (!(event.target instanceof Node) || !this.element.contains(event.target)) return;
    this.clickButton = undefined;
    this.touchActivation = undefined;
    if (this.gesture) {
      this.gesture.cancelled = true;
      return;
    }
    this.gesture = {
      pointerId: event.pointerId, startTime: event.timeStamp, x: event.clientX, y: event.clientY,
      scrollLeft: this.scrollPosition(), button: this.getButton(event.target),
      cancelled: (event.pointerType !== 'touch' && event.button !== 0) || this.touchCount > 1 || this.scrolling,
    };
  };

  private moved(event: PointerEvent, gesture: ShortcutGesture): boolean {
    return Math.hypot(event.clientX - gesture.x, event.clientY - gesture.y) > 8
      || this.scrollPosition() !== gesture.scrollLeft;
  }

  private scrollPosition(): number {
    return this.scrollAxis === 'x' ? this.element.scrollLeft : this.element.scrollTop;
  }

  private readonly onPointerMove = (event: PointerEvent): void => {
    const gesture = this.gesture;
    if (gesture?.pointerId === event.pointerId && this.moved(event, gesture)) this.invalidate();
  };

  private readonly onPointerUp = (event: PointerEvent): void => {
    const gesture = this.gesture;
    if (gesture?.pointerId !== event.pointerId) return;
    const button = gesture.button;
    this.gesture = undefined;
    if (button && !gesture.cancelled && !this.moved(event, gesture)) {
      if (this.getButton(document.elementFromPoint(event.clientX, event.clientY)) === button) {
        // A command may remove its button. Cancel compatibility mouse events
        // in touchend before activating a validated tap or long press.
        if (event.pointerType === 'touch') this.touchActivation = { button, duration: event.timeStamp - gesture.startTime };
        else this.clickButton = button;
      }
    }
  };

  private readonly onPointerCancel = (event: PointerEvent): void => {
    if (this.gesture?.pointerId === event.pointerId) this.cancel();
  };

  private readonly onBlur = (): void => {
    this.cancel();
    this.touchCount = 0;
    if (this.scrolling) this.observeScroll();
  };

  private readonly onTouchChange = (event: TouchEvent): void => {
    this.touchCount = Array.from(event.touches).filter((touch) =>
      touch.target instanceof Node && this.element.contains(touch.target)).length;
    if (this.touchCount > 1) this.invalidate();
    if (this.touchCount === 0 && this.scrolling) this.observeScroll();
  };

  private readonly onTouchEnd = (event: TouchEvent): void => {
    const activation = this.touchActivation;
    this.touchActivation = undefined;
    this.onTouchChange(event);
    if (!activation) return;
    const button = activation.button;
    if (!Array.from(event.changedTouches).some((touch) => this.getButton(touch.target) === button)) return;
    // Secondary touch pointers also need explicit activation: Chrome does not
    // generate a native click for them. Suppress the primary pointer's native
    // mouse sequence first, then activate this validated tap exactly once.
    if (event.cancelable) event.preventDefault();
    if (this.onTouchActivate) this.onTouchActivate(button, activation.duration);
    else button.click();
  };

  private readonly onTouchCancel = (event: TouchEvent): void => {
    if (Array.from(event.changedTouches).some((touch) =>
      touch.target instanceof Node && this.element.contains(touch.target))) this.cancel();
    this.onTouchChange(event);
  };

  private readonly onScroll = (): void => {
    const position = this.scrollPosition();
    // Layout updates deliver their scroll events asynchronously. They must not
    // start a new inertia guard after their final offset was explicitly synced.
    if (position === this.lastScrollEventPosition) return;
    this.lastScrollEventPosition = position;
    this.invalidate();
    this.scrolling = true;
    this.lastScrollLeft = position;
    this.lastScrollTime = performance.now();
    this.observeScroll();
  };

  private observeScroll(): void {
    if (this.frame === undefined) this.frame = window.requestAnimationFrame(this.onScrollFrame);
  }

  private readonly onScrollFrame = (time: number): void => {
    this.frame = undefined;
    const left = this.scrollPosition();
    if (left !== this.lastScrollLeft) {
      this.lastScrollLeft = left;
      this.lastScrollTime = time;
    }
    // A held touch or recently moving native scroller is still part of the scroll gesture.
    // Observe actual position each frame; never schedule or replay a command after settling.
    if (this.touchCount > 0) return;
    if (time - this.lastScrollTime < 120) this.observeScroll();
    else this.scrolling = false;
  };

  private readonly onActivationKey = (event: KeyboardEvent): void => {
    if ((event.key === 'Enter' || event.key === ' ') && this.getButton(event.target)) event.stopPropagation();
  };

  private readonly onClick = (event: MouseEvent): void => {
    // Keyboard and assistive activation have no pointing-device gesture.
    if (event.detail === 0) return;
    const allowed = this.clickButton !== undefined && this.clickButton === this.getButton(event.target);
    this.clickButton = undefined;
    if (allowed) return;
    if (event.cancelable) event.preventDefault();
    event.stopImmediatePropagation();
  };
}
