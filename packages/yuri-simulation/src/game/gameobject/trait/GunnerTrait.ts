import { VeteranLevel } from '../unit/VeteranLevel';
import type { ArmedTraitControl } from './ArmedTrait';
import { NotifyTick } from './interface/NotifyTick';

interface GunnerTransportUnit {
  rules: { ifvMode?: number };
}

interface GunnerObject {
  transportTrait: { units: GunnerTransportUnit[] };
  rules: { turretIndexesByIfvMode: Map<number, number>; turretCount: number };
  armedTrait?: Pick<ArmedTraitControl, 'selectSpecialWeapon'>;
  veteranLevel: VeteranLevel;
  turretNo: number;
}

let __export_GunnerTrait: typeof s;
class s {
  lastHadGunner: boolean | undefined;

  [NotifyTick.onTick](object: GunnerObject): void {
    var turretNo: number, ifvMode: number;
    !!object.transportTrait.units.length !== this.lastHadGunner &&
      ((this.lastHadGunner = !!object.transportTrait.units.length),
      (ifvMode = turretNo = object.transportTrait.units[0]?.rules.ifvMode ?? 0),
      (turretNo = object.rules.turretIndexesByIfvMode.get(turretNo) ?? 0) < object.rules.turretCount &&
        ((object.turretNo = turretNo), object.armedTrait?.selectSpecialWeapon(ifvMode, object.veteranLevel === VeteranLevel.Elite)));
  }
  getUiNameForIfvMode(ifvMode: number, unitName: string | undefined): string | undefined {
    switch (ifvMode) {
      case 0:
        return 'tip:rocket';
      case 1:
        return 'tip:repair';
      case 2:
      case 4:
      case 5:
        return 'tip:machinegun';
      default:
        return unitName ? 'name:' + unitName.toLowerCase() : void 0;
    }
  }
}
__export_GunnerTrait = s;
export { __export_GunnerTrait as GunnerTrait };
