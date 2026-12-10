interface HudPointer {
  lock(): void;
  unlock(): void;
  setNativeControls(enabled: boolean): void;
}

/** Driving controls own native mode; HUD layout never disables mouse capture. */
export class HudPointerMode {
  private drivingNative = false;
  private menuOpen = false;
  private native = false;
  private disposed = false;

  constructor(private readonly pointer: HudPointer) {}

  setDrivingNativeControls(enabled: boolean): void {
    if (this.disposed) return;
    this.drivingNative = enabled;
    this.apply();
  }

  setMenuOpen(open: boolean): void {
    if (!this.disposed) this.menuOpen = open;
  }

  private apply(): void {
    const native = this.drivingNative;
    if (native === this.native) return;
    this.native = native;
    this.pointer.setNativeControls(native);
    // Menu handlers restore their own lock when the menu closes.
    if (!native && !this.menuOpen) this.pointer.lock();
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.pointer.unlock();
    this.pointer.setNativeControls(false);
  }
}
