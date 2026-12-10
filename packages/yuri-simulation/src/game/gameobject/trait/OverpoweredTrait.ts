import * as AttackTaskModule from '../task/AttackTask';
import { NotifyTick } from './interface/NotifyTick';

export interface OverpoweredAttackTask {
  setWeapon(weapon: unknown): void;
  cancel(): void;
}
export interface OverpoweredObject<Owner = unknown> {
  owner: Owner;
  poweredTrait?: { isPoweredOn(requireFullPower?: boolean): boolean };
  unitOrderTrait: { getCurrentTask(): unknown };
  primaryWeapon?: unknown;
  secondaryWeapon?: unknown;
  armedTrait?: { primaryWeapon?: unknown; secondaryWeapon?: unknown };
}
export interface OverpoweredCharger<Owner = unknown> {
  owner: Owner;
  isDestroyed: boolean;
  isCrashing: boolean;
  attackTrait?: { currentTarget?: { obj?: OverpoweredObject<Owner> } };
}

const AttackTask: Function = AttackTaskModule.AttackTask;

let __export_OverpoweredTrait: typeof s;
class s<Owner = unknown> {
  obj: OverpoweredObject<Owner> | undefined;
  chargers: Set<OverpoweredCharger<Owner>>;
  constructor(e: OverpoweredObject<Owner>) {
    ((this.obj = e), (this.chargers = new Set()));
  }
  isOverpowered(): boolean {
    let e = 1;
    return (this.obj?.poweredTrait?.isPoweredOn(!0) || (e += 2), this.chargers.size >= e);
  }
  hasChargersToPowerOn(): boolean {
    return 2 <= this.chargers.size;
  }
  chargeFrom(e: OverpoweredCharger<Owner>): void {
    (this.chargers.add(e), this.swapAttackTaskWeapon());
  }
  [NotifyTick.onTick](i: OverpoweredObject<Owner>): void {
    if (0 < this.chargers.size) {
      let t = !1;
      (this.chargers.forEach((e) => {
        (e.isDestroyed || e.isCrashing || e.owner !== i.owner || e.attackTrait?.currentTarget?.obj !== i) &&
          (this.chargers.delete(e), (t = !0));
      }),
        t && this.swapAttackTaskWeapon());
    }
  }
  swapAttackTaskWeapon(): void {
    let e = this.obj?.unitOrderTrait.getCurrentTask();
    var t;
    e instanceof AttackTask && ((t = this.getWeapon()) ? (e as OverpoweredAttackTask).setWeapon(t) : (e as OverpoweredAttackTask).cancel());
  }
  getWeapon(): unknown {
    return this.isOverpowered()
      ? (this.obj?.secondaryWeapon ?? this.obj?.primaryWeapon)
      : this.obj?.primaryWeapon;
  }
  dispose(): void {
    ((this.obj = void 0), this.chargers.clear());
  }
}
__export_OverpoweredTrait = s;
export { __export_OverpoweredTrait as OverpoweredTrait };
