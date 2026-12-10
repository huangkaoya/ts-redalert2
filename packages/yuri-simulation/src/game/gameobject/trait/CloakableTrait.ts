import { ObjectCloakChangeEvent, type ObjectCloakChangeEventPayload } from '../../event/ObjectCloakChangeEvent';
import { GameSpeed } from '../../GameSpeed';
import { NotifyDamage } from './interface/NotifyDamage';
import { NotifySpawn } from './interface/NotifySpawn';
import { NotifyTick } from './interface/NotifyTick';

export interface CloakableObject {
  isVehicle(): boolean;
  submergibleTrait?: { isSubmerged(): boolean };
  temporalTrait: { getTarget(): unknown };
}
export interface CloakableGame {
  events: { dispatch(event: ObjectCloakChangeEventPayload<CloakableObject>): void };
}

let __export_CloakableTrait: typeof o;
class o {
  gameObject: CloakableObject | undefined;
  cloakDelayMinutes: number;
  isActive: boolean;
  cooldownTicks!: number;
  private sensorVisibility?: (viewer: unknown) => boolean;
  constructor(e: CloakableObject, t: number) {
    ((this.gameObject = e), (this.cloakDelayMinutes = t), (this.isActive = !1), this.resetCloakCooldown());
  }
  isCloaked(): boolean {
    return this.isActive;
  }
  setSensorVisibility(visible: (viewer: unknown) => boolean): void {
    this.sensorVisibility = visible;
  }
  isDetectedBy(viewer: unknown): boolean | undefined {
    return this.sensorVisibility?.(viewer);
  }
  uncloak(e: CloakableGame): void {
    const t = this.isActive;
    (this.resetCloakCooldown(),
      t && ((this.isActive = !1), e.events.dispatch(new ObjectCloakChangeEvent(this.gameObject!))));
  }
  resetCloakCooldown(): void {
    this.cooldownTicks = Math.floor(60 * this.cloakDelayMinutes * GameSpeed.BASE_TICKS_PER_SECOND);
  }
  [NotifySpawn.onSpawn](_e: CloakableObject, _t: CloakableGame): void {
    this.resetCloakCooldown();
  }
  [NotifyTick.onTick](e: CloakableObject, t: CloakableGame): void {
    (0 < this.cooldownTicks && this.cooldownTicks--,
      !(this.cooldownTicks <= 0) ||
        this.isActive ||
        (e.isVehicle() && e.submergibleTrait && !e.submergibleTrait.isSubmerged()) ||
        e.temporalTrait.getTarget() ||
        ((this.isActive = !0), t.events.dispatch(new ObjectCloakChangeEvent(this.gameObject!))));
  }
  [NotifyDamage.onDamage](_e: CloakableObject, t: CloakableGame): void {
    this.uncloak(t);
  }
  dispose(): void {
    this.sensorVisibility = undefined;
    this.gameObject = void 0;
  }
}
__export_CloakableTrait = o;
export { __export_CloakableTrait as CloakableTrait };
