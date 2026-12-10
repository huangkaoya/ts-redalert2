import type { IniValueReader } from '../IniValueReader';

export interface RepairRuleValues {
  reloadRate: number | undefined;
  repairPercent: number | undefined;
  repairRate: number | undefined;
  repairStep: number | undefined;
  uRepairRate: number | undefined;
  iRepairRate: number | undefined;
  iRepairStep: number | undefined;
}

export type ConfiguredRepairRuleValues = { [Key in keyof RepairRuleValues]: number };

let __export_RepairRules: typeof i;
class i implements RepairRuleValues {
  selfHealInfantryFrames = 1000;
  selfHealInfantryAmount = 1;
  selfHealUnitFrames = 1000;
  selfHealUnitAmount = 1;
  reloadRate: number | undefined;
  repairPercent: number | undefined;
  repairRate: number | undefined;
  repairStep: number | undefined;
  uRepairRate: number | undefined;
  iRepairRate: number | undefined;
  iRepairStep: number | undefined;

  readIni(ini: Pick<IniValueReader, 'getNumber'>): this {
    this.selfHealInfantryFrames = Math.trunc(ini.getNumber('SelfHealInfantryFrames', 1000));
    this.selfHealInfantryAmount = Math.trunc(ini.getNumber('SelfHealInfantryAmount', 1));
    this.selfHealUnitFrames = Math.trunc(ini.getNumber('SelfHealUnitFrames', 1000));
    this.selfHealUnitAmount = Math.trunc(ini.getNumber('SelfHealUnitAmount', 1));
    return (
      (this.reloadRate = ini.getNumber('ReloadRate')),
      (this.repairPercent = ini.getNumber('RepairPercent')),
      (this.repairRate = ini.getNumber('RepairRate')),
      (this.repairStep = ini.getNumber('RepairStep')),
      (this.uRepairRate = ini.getNumber('URepairRate')),
      (this.iRepairRate = ini.getNumber('IRepairRate')),
      (this.iRepairStep = ini.getNumber('IRepairStep')),
      this
    );
  }
}
__export_RepairRules = i;
export { __export_RepairRules as RepairRules };
