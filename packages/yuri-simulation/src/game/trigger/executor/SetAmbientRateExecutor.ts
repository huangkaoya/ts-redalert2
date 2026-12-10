import { int32ToFloat32 } from '../../../util/number';
import { TriggerExecutor, type TriggerActionWithParams, type TriggerRef } from '../TriggerExecutor';

type AmbientRateRuntime = { mapLightingTrait: { setAmbientChangeRate(rate: number): void } };

let __export_SetAmbientRateExecutor: typeof s;
class s extends TriggerExecutor<TriggerActionWithParams, TriggerRef> {
  execute(game: AmbientRateRuntime): void {
    const rate = int32ToFloat32(Number(this.action.params[1]));
    game.mapLightingTrait.setAmbientChangeRate(rate);
  }
}
__export_SetAmbientRateExecutor = s;
export { __export_SetAmbientRateExecutor as SetAmbientRateExecutor };
