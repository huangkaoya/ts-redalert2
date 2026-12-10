import { int32ToFloat32 } from '../../../util/number';
import { TriggerExecutor, type TriggerActionWithParams, type TriggerRef } from '../TriggerExecutor';

type AmbientStepRuntime = { mapLightingTrait: { setAmbientChangeStep(step: number): void } };

let __export_SetAmbientStepExecutor: typeof s;
class s extends TriggerExecutor<TriggerActionWithParams, TriggerRef> {
  execute(game: AmbientStepRuntime): void {
    const step = int32ToFloat32(Number(this.action.params[1]));
    game.mapLightingTrait.setAmbientChangeStep(step);
  }
}
__export_SetAmbientStepExecutor = s;
export { __export_SetAmbientStepExecutor as SetAmbientStepExecutor };
