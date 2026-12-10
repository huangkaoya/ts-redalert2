import type { IniValueReader } from '../IniValueReader';

let __export_VeteranRules: typeof i;
class i {
  veteranRatio: number | undefined;
  veteranCombat: number | undefined;
  veteranSpeed: number | undefined;
  veteranSight: number | undefined;
  veteranArmor: number | undefined;
  veteranROF: number | undefined;
  veteranCap: number | undefined;
  initialVeteran: boolean | undefined;

  readIni(ini: Pick<IniValueReader, 'getNumber' | 'getBool'>): this {
    return (
      (this.veteranRatio = ini.getNumber('VeteranRatio', 3)),
      (this.veteranCombat = ini.getNumber('VeteranCombat', 1)),
      (this.veteranSpeed = ini.getNumber('VeteranSpeed', 1)),
      (this.veteranSight = Math.max(1, ini.getNumber('VeteranSight', 1))),
      (this.veteranArmor = ini.getNumber('VeteranArmor', 1)),
      (this.veteranROF = ini.getNumber('VeteranROF', 1)),
      (this.veteranCap = ini.getNumber('VeteranCap', 2)),
      (this.initialVeteran = ini.getBool('InitialVeteran')),
      this
    );
  }
}
__export_VeteranRules = i;
export { __export_VeteranRules as VeteranRules };
