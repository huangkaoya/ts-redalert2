let __export_Timer: typeof i;
class i {
  activeTicks: number;
  activeFor: number | undefined;
  activeSince: number | undefined;

  constructor() {
    this.activeTicks = 0;
  }
  isActive(): boolean {
    return 0 < this.activeTicks;
  }
  setActiveFor(ticks: number, currentTick?: number): void {
    ((this.activeTicks = ticks), (this.activeFor = ticks), (this.activeSince = currentTick));
  }
  reset(): void {
    ((this.activeTicks = 0), (this.activeSince = void 0), (this.activeFor = void 0));
  }
  getTicksLeft(): number {
    return this.activeTicks;
  }
  getInitialTicks(): number {
    return this.activeFor ?? 0;
  }
  tick(currentTick: number): boolean {
    return (
      0 < this.activeTicks &&
      (this.activeTicks--,
      this.activeTicks <= 0 || (void 0 !== this.activeSince && currentTick - this.activeSince > this.activeFor!)) &&
      (this.reset(), !0)
    );
  }
}
__export_Timer = i;
export type Timer = i;
export { __export_Timer as Timer };
