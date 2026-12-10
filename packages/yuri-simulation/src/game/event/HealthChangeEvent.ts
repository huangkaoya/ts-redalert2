import { EventType } from './EventType';

let __export_HealthChangeEvent: typeof i;
class i<Target = unknown> {
  target: Target;
  currentHealth: number;
  prevHealth: number;
  type: EventType.HealthChange;

  constructor(target: Target, currentHealth: number, prevHealth: number) {
    ((this.target = target), (this.currentHealth = currentHealth), (this.prevHealth = prevHealth), (this.type = EventType.HealthChange));
  }
}
__export_HealthChangeEvent = i;
export { __export_HealthChangeEvent as HealthChangeEvent };
