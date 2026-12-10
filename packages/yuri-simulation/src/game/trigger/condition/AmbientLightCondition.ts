import { TriggerCondition, type TriggerConditionRef, type TriggerEventRef } from '../TriggerCondition';

type AmbientConditionType = 'above' | 'below';
type AmbientLightRuntime = { mapLightingTrait: { getAmbient(): { ambient: number } } };

let __export_AmbientLightCondition: typeof r;
class r extends TriggerCondition {
  type: AmbientConditionType;
  threshold: number;
  previousAmbient: number | undefined;
  constructor(event: TriggerEventRef, trigger: TriggerConditionRef, type: AmbientConditionType) {
    (super(event, trigger), (this.type = type), (this.threshold = Number(event.params[1]) / 100));
  }
  check(game: AmbientLightRuntime): boolean {
    const previousAmbient = this.previousAmbient;
    const ambient = game.mapLightingTrait.getAmbient().ambient;
    return (
      (this.previousAmbient = ambient),
      void 0 !== previousAmbient &&
        previousAmbient !== ambient &&
        ('above' === this.type ? ambient >= this.threshold && previousAmbient < this.threshold : ambient <= this.threshold && previousAmbient > this.threshold)
    );
  }
}
__export_AmbientLightCondition = r;
export { __export_AmbientLightCondition as AmbientLightCondition };
