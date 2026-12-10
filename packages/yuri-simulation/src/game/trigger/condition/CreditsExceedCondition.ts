import { TriggerCondition } from '../TriggerCondition';
let __export_CreditsExceedCondition: typeof r;
class r extends TriggerCondition {
  threshold: number;
  constructor(event: ConstructorParameters<typeof TriggerCondition>[0], trigger: ConstructorParameters<typeof TriggerCondition>[1]) {
    (super(event, trigger), (this.threshold = Number(event.params[1])));
  }
  check(_game: unknown, _event: unknown): boolean {
    return !!this.player && this.player.credits > this.threshold;
  }
}
__export_CreditsExceedCondition = r;
export { __export_CreditsExceedCondition as CreditsExceedCondition };
