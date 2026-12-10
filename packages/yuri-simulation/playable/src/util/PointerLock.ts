import { CompositeDisposable } from './disposable/CompositeDisposable';
import { EventDispatcher, type EventLike } from './event';

interface PointerLockRequestResult {
  catch?(onRejected: (error: unknown) => unknown): unknown;
}

/**
 * Manages the browser pointer-lock lifecycle for a single interactive element.
 *
 * The DOM declaration describes `requestPointerLock()` as returning a promise,
 * while older supported browsers return `void`. Keep that runtime compatibility
 * without weakening the public request API.
 */
let __export_PointerLock: typeof s;
class s {
  private readonly element: Element;
  private readonly document: Document;
  private readonly _onChange: EventDispatcher<boolean, s>;
  private readonly disposables: CompositeDisposable;
  private listening: boolean;

  get onChange(): EventLike<boolean, s> {
    return this._onChange.asEvent();
  }

  constructor(element: Element, document: Document) {
    ((this.element = element),
      (this.document = document),
      (this._onChange = new EventDispatcher<boolean, s>()),
      (this.disposables = new CompositeDisposable()),
      (this.listening = false));
  }

  async request(options?: PointerLockOptions): Promise<void> {
    if (options?.unadjustedMovement)
      try {
        await this.requestInternal({ unadjustedMovement: true });
      } catch (error) {
        if ((error as { name: string }).name !== 'NotSupportedError') throw error;
        await this.requestInternal();
      }
    else await this.requestInternal();
  }

  private async requestInternal(options?: PointerLockOptions): Promise<void> {
    if (this.isActive()) return;
    if (!this.listening) {
      this.listening = true;
      const onChange = () => this._onChange.dispatch(this, this.isActive());
      this.document.addEventListener('pointerlockchange', onChange, false);
      this.disposables.add(() => this.document.removeEventListener('pointerlockchange', onChange, false));

      const onTouchStart = () => {
        this.exit().catch((error: unknown) => console.error(error));
      };
      this.document.addEventListener('touchstart', onTouchStart, false);
      this.disposables.add(() => this.document.removeEventListener('touchstart', onTouchStart, false));
    }

    return new Promise<void>((resolve, reject) => {
      const onChange = () => {
        (this.document.removeEventListener('pointerlockchange', onChange, false),
          this.document.removeEventListener('pointerlockerror', onError, false),
          resolve());
      };
      const onError = (event: Event) => {
        (this.document.removeEventListener('pointerlockchange', onChange, false),
          this.document.removeEventListener('pointerlockerror', onError, false),
          console.error(event),
          reject(new Error('Pointer lock error')));
      };
      this.document.addEventListener('pointerlockerror', onError, false);
      this.document.addEventListener('pointerlockchange', onChange, false);
      const result: PointerLockRequestResult | void = this.element.requestPointerLock(options);
      result?.catch?.(reject);
    });
  }

  async exit(): Promise<void> {
    if (!this.isActive()) return;
    return new Promise<void>((resolve, reject) => {
      const onChange = () => {
        (this.document.removeEventListener('pointerlockchange', onChange, false),
          this.document.removeEventListener('pointerlockerror', onError, false),
          resolve());
      };
      const onError = (event: Event) => {
        (this.document.removeEventListener('pointerlockchange', onChange, false),
          this.document.removeEventListener('pointerlockerror', onError, false),
          console.error(event),
          reject(new Error('Pointer lock error')));
      };
      this.document.addEventListener('pointerlockerror', onError, false);
      this.document.addEventListener('pointerlockchange', onChange, false);
      this.document.exitPointerLock();
    });
  }

  isActive(): boolean {
    return this.element === this.document.pointerLockElement;
  }

  dispose(): void {
    this.disposables.dispose();
  }
}
__export_PointerLock = s;
export { __export_PointerLock as PointerLock };
