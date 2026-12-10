import { CompositeDisposable } from '../util/disposable/CompositeDisposable';
import { setupFullScreenChangeListener } from '../util/fullScreen';
import { EventDispatcher, type EventLike } from '../util/event';
import type { KeyboardShortcut } from './screen/options/component/getHumanReadableKey';

let __export_FullScreen: typeof a;

interface FullScreenDocument extends Document {
  webkitFullscreenEnabled?: boolean;
}

/** DOM lib omits ScreenOrientation.lock; keep optional until typings catch up. */
type LockableScreenOrientation = ScreenOrientation & {
  lock?(orientation: 'landscape'): Promise<void>;
};

type FullScreenHotKey = KeyboardShortcut & { keyCode: number };

function isMobileLikeDevice(): boolean {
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

async function lockLandscapeOrientation(): Promise<void> {
  if (!isMobileLikeDevice()) return;
  try {
    await (screen.orientation as LockableScreenOrientation).lock?.('landscape');
  } catch (error) {
    console.warn('Orientation lock failed', error);
  }
}

function unlockOrientation(): void {
  if (!isMobileLikeDevice()) return;
  try {
    screen.orientation.unlock();
  } catch (_error) {}
}

class a {
  static hotKey: FullScreenHotKey = {
    altKey: true,
    shiftKey: false,
    ctrlKey: false,
    metaKey: false,
    keyCode: 'F'.charCodeAt(0),
  };

  private readonly disposables = new CompositeDisposable();
  private readonly _onChange = new EventDispatcher<boolean, a>();
  private readonly handleFullScreenChange = (enabled: boolean): void => {
    this._onChange.dispatch(this, enabled);
  };

  static isFullScreenHotKey(event: KeyboardShortcut): boolean {
    return (
      event.keyCode === this.hotKey.keyCode &&
      event.altKey === this.hotKey.altKey &&
      event.shiftKey === this.hotKey.shiftKey &&
      event.ctrlKey === this.hotKey.ctrlKey &&
      event.metaKey === this.hotKey.metaKey
    );
  }

  get onChange(): EventLike<boolean, a> {
    return this._onChange.asEvent();
  }

  constructor(private readonly document: FullScreenDocument) {}

  init(): void {
    const handleKeyDown = (event: KeyboardEvent): void => {
      if (a.isFullScreenHotKey(event)) {
        event.preventDefault();
        event.stopPropagation();
        this.toggle();
      }
    };
    this.document.addEventListener('keydown', handleKeyDown);
    this.disposables.add(() => this.document.removeEventListener('keydown', handleKeyDown));
    const removeFullScreenChangeListener = setupFullScreenChangeListener(this.document, this.handleFullScreenChange);
    if (removeFullScreenChangeListener) this.disposables.add(removeFullScreenChangeListener);
  }

  toggle(): void {
    this.toggleAsync().catch((error) => console.error(error));
  }

  isFullScreen(): boolean {
    return !!this.document.fullscreenElement;
  }

  isAvailable(): boolean {
    return this.document.fullscreenEnabled || this.document.webkitFullscreenEnabled === true;
  }

  async toggleAsync(): Promise<void> {
    if (this.document.fullscreenElement) {
      unlockOrientation();
      await this.document.exitFullscreen();
    } else {
      await this.document.documentElement.requestFullscreen();
      await lockLandscapeOrientation();
    }
  }

  dispose(): void {
    this.disposables.dispose();
  }
}

__export_FullScreen = a;
export { __export_FullScreen as FullScreen };
