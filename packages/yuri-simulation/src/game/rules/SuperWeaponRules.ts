import { SuperWeaponType } from '../type/SuperWeaponType';
import type { SuperWeaponRuntimeRules } from '../SuperWeapon';
import type { IniValueReader } from './IniValueReader';

let __export_SuperWeaponRules: typeof r;
class r implements SuperWeaponRuntimeRules {
  index: number;
  disableableFromShell: boolean | undefined;
  isPowered: boolean | undefined;
  name: string | undefined;
  preClick: boolean | undefined;
  preDependent: SuperWeaponType | undefined;
  postClick: boolean | undefined;
  range = 0;
  lineMultiplier = 0;
  rechargeTime: number | undefined;
  showTimer: boolean | undefined;
  sidebarImage: string | undefined;
  type: SuperWeaponType | undefined;
  uiName: string | undefined;
  weaponType: string | undefined;

  constructor(index: number) {
    this.index = index;
  }
  readIni(ini: IniValueReader): this {
    return (
      (this.disableableFromShell = ini.getBool('DisableableFromShell')),
      (this.isPowered = ini.getBool('IsPowered', !0)),
      (this.name = ini.name),
      (this.preClick = ini.getBool('PreClick')),
      (this.preDependent = ini.getEnum('PreDependent', SuperWeaponType, void 0)),
      (this.postClick = ini.getBool('PostClick')),
      (this.range = Math.fround(ini.getNumber('Range', 0))),
      (this.lineMultiplier = Math.trunc(ini.getNumber('LineMultiplier', 0))),
      (this.rechargeTime = ini.getNumber('RechargeTime', 5)),
      (this.showTimer = ini.getBool('ShowTimer')),
      (this.sidebarImage = ini.getString('SidebarImage').toLowerCase()),
      (this.type = ini.getEnum('Type', SuperWeaponType, void 0)),
      (this.uiName = ini.getString('UIName')),
      (this.weaponType = ini.getString('WeaponType') || void 0),
      this
    );
  }
}
__export_SuperWeaponRules = r;
export { __export_SuperWeaponRules as SuperWeaponRules };
