import { GameSpeed } from '../../GameSpeed';
import { ZoneType } from '../unit/ZoneType';
import { NotifyTick } from './interface/NotifyTick';

export interface ReloadableUnit {
  ammo: number;
  ammoTrait?: { ammo: number; isFull(): boolean };
  rules: { manualReload: boolean; reloadRate: number };
  zone: number;
}
export interface UnitReloadDock {
  hasDockedUnits(): boolean;
  getDockedUnits(): ReloadableUnit[];
}
export interface UnitReloadObject {
  dockTrait?: UnitReloadDock;
}
export interface UnitReloadGame {
  rules: { general: { repair: { reloadRate: number } } };
}

let __export_UnitReloadTrait: typeof a;
class a {
  unitCooldowns = new WeakMap<ReloadableUnit, number>();
  [NotifyTick.onTick](t: UnitReloadObject, i: UnitReloadGame): void {
    if (!t.dockTrait || !t.dockTrait.hasDockedUnits()) return;
    const docked = t.dockTrait.getDockedUnits();
    if (docked.every((e) => !this.canReloadUnit(e))) return;
    const globalRate = i.rules.general.repair.reloadRate;
    const candidates = 0 === docked[0].ammo ? docked.slice(0, 1) : docked;
    for (const u of candidates) {
      if (!this.canReloadUnit(u)) continue;
      const rate = u.rules.reloadRate > 0 ? u.rules.reloadRate : globalRate;
      const period = GameSpeed.BASE_TICKS_PER_SECOND * rate * 60;
      let cd = this.unitCooldowns.get(u);
      if (cd === undefined) cd = period;
      if (cd <= 0) {
        this.unitCooldowns.set(u, period);
        u.ammoTrait!.ammo++;
      } else {
        this.unitCooldowns.set(u, cd - 1);
      }
    }
  }
  canReloadUnit(e: ReloadableUnit): boolean {
    return !(!e.ammoTrait || !e.rules.manualReload || e.ammoTrait.isFull() || e.zone === ZoneType.Air);
  }
}
__export_UnitReloadTrait = a;
export { __export_UnitReloadTrait as UnitReloadTrait };
