import { EventType } from './EventType';

let __export_SuperWeaponReadyEvent: typeof r;
class r<Target = unknown> {
  target: Target;
  type: EventType.SuperWeaponReady;

  constructor(target: Target) {
    ((this.target = target), (this.type = EventType.SuperWeaponReady));
  }
}
__export_SuperWeaponReadyEvent = r;
export { __export_SuperWeaponReadyEvent as SuperWeaponReadyEvent };
