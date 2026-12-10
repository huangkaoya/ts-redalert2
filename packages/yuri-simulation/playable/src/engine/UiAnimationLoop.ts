import type { RendererStats } from './gfx/RendererTypes';

export type UiAnimationRenderer = {
  update(timestamp: number): void;
  render(): void;
  flush(): void;
  getStats(): RendererStats | undefined;
};

let __export_UiAnimationLoop: typeof i;
class i {
  renderer: UiAnimationRenderer;
  isStarted: boolean;
  paused: boolean | undefined;
  rafId: number | undefined;
  backgroundIntervalId: ReturnType<typeof setInterval> | undefined;
  doBackgroundFrame: (timestamp: number) => void;
  doFrame: (timestamp: number) => void;
  handleVisibilityChange: () => void;
  constructor(renderer: UiAnimationRenderer) {
    ((this.renderer = renderer),
      (this.isStarted = !1),
      (this.doBackgroundFrame = (timestamp) => {
        this.isStarted && this.paused && this.renderer.update(timestamp);
      }),
      (this.doFrame = (timestamp) => {
        if (this.isStarted && !this.paused) {
          const stats = this.renderer.getStats();
          (stats && stats.begin(), this.renderer.update(timestamp), this.renderer.render(), stats && stats.end(), (this.rafId = requestAnimationFrame(this.doFrame)));
        }
      }),
      (this.handleVisibilityChange = () => {
        const hidden = document.hidden;
        this.paused !== hidden &&
          ((this.paused = hidden), this.paused ? (this.rafId && (cancelAnimationFrame(this.rafId), (this.rafId = void 0)), (this.backgroundIntervalId = setInterval(() => { const timestamp = performance.now(); this.doBackgroundFrame(timestamp); }, 1e3))) : (this.backgroundIntervalId && (clearInterval(this.backgroundIntervalId), (this.backgroundIntervalId = void 0)), (this.rafId = requestAnimationFrame(this.doFrame))));
      }));
  }
  start(): void {
    this.isStarted || ((this.isStarted = !0), (this.paused = !1), document.hidden ? this.handleVisibilityChange() : (this.rafId = requestAnimationFrame(this.doFrame)), document.addEventListener('visibilitychange', this.handleVisibilityChange));
  }
  stop(): void {
    this.isStarted && ((this.isStarted = !1), this.rafId && (cancelAnimationFrame(this.rafId), (this.rafId = void 0)), this.backgroundIntervalId && (clearInterval(this.backgroundIntervalId), (this.backgroundIntervalId = void 0)), document.removeEventListener('visibilitychange', this.handleVisibilityChange));
  }
  destroy(): void { (this.stop(), this.renderer.flush()); }
}
__export_UiAnimationLoop = i;
export { __export_UiAnimationLoop as UiAnimationLoop };
