import { TriggerExecutor, type TriggerActionWithParams } from '../TriggerExecutor';
type Runtime = { mapLightingTrait: { setTargetAmbientIntensity(intensity: number): void } };
let __export_SetAmbientLightExecutor: typeof r;
class r extends TriggerExecutor<TriggerActionWithParams> {
  execute(game: Runtime): void {
    var intensity = Number(this.action.params[1]) / 100;
    game.mapLightingTrait.setTargetAmbientIntensity(intensity);
  }
}
__export_SetAmbientLightExecutor = r;
export { __export_SetAmbientLightExecutor as SetAmbientLightExecutor };
