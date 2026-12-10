import { TriggerExecutor, type TriggerActionWithParams, type TriggerRef } from '../TriggerExecutor';

type ResizePlayerViewRuntime = {
  map: { mapBounds: { updateRawLocalSize(size: { x: number; y: number; width: number; height: number }): void } };
};

let __export_ResizePlayerViewExecutor: typeof r;
class r extends TriggerExecutor<TriggerActionWithParams, TriggerRef> {
  execute(game: ResizePlayerViewRuntime): void {
    const [x, y, width, height] = this.action.params.slice(2, 6).map(Number);
    game.map.mapBounds.updateRawLocalSize({
      x,
      y,
      width,
      height,
    });
  }
}
__export_ResizePlayerViewExecutor = r;
export { __export_ResizePlayerViewExecutor as ResizePlayerViewExecutor };
