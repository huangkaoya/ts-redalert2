import type { IniValueReader } from './IniValueReader';

let __export_CrateRules: typeof i;
class i {
  crateMaximum: number | undefined;
  crateMinimum: number | undefined;
  crateRadius: number | undefined;
  crateRegen: number | undefined;
  unitCrateType: string | undefined;
  healCrateSound: string | undefined;
  crateImg: string | undefined;
  waterCrateImg: string | undefined;
  freeMCV: boolean | undefined;

  readIni(ini: Pick<IniValueReader, 'getNumber' | 'getString' | 'getBool'>): this {
    ((this.crateMaximum = ini.getNumber('CrateMaximum')),
      (this.crateMinimum = ini.getNumber('CrateMinimum')),
      (this.crateRadius = ini.getNumber('CrateRadius')),
      (this.crateRegen = ini.getNumber('CrateRegen')));
    let unitCrateType = ini.getString('UnitCrateType');
    return (
      (this.unitCrateType = 'none' !== unitCrateType.toLowerCase() ? unitCrateType : void 0),
      (this.healCrateSound = ini.getString('HealCrateSound')),
      (this.crateImg = ini.getString('CrateImg')),
      (this.waterCrateImg = ini.getString('WaterCrateImg')),
      (this.freeMCV = ini.getBool('FreeMCV')),
      this
    );
  }
}
__export_CrateRules = i;
export { __export_CrateRules as CrateRules };
