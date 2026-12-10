import type { IniValueReader } from './IniValueReader';

let __export_AiRules: typeof i;
class i {
  barracksLimit: number | undefined;
  barracksRatio: number | undefined;
  buildBarracks: string[] | undefined;
  buildDefense: string[] | undefined;
  buildPower: string[] | undefined;
  buildRadar: string[] | undefined;
  buildRefinery: string[] | undefined;
  buildTech: string[] | undefined;
  buildWeapons: string[] | undefined;
  defenseLimit: number | undefined;
  defenseRatio: number | undefined;
  refineryLimit: number | undefined;
  refineryRatio: number | undefined;
  tiberiumFarScan: number | undefined;
  tiberiumNearScan: number | undefined;
  warLimit: number | undefined;
  warRatio: number | undefined;

  readIni(ini: IniValueReader): void {
    ((this.barracksLimit = ini.getNumber('BarracksLimit', 2)),
      (this.barracksRatio = ini.getFixed('BarracksRatio', 0.16)),
      (this.buildBarracks = ini.getArray('BuildBarracks')),
      (this.buildDefense = ini.getArray('BuildDefense')),
      (this.buildPower = ini.getArray('BuildPower')),
      (this.buildRadar = ini.getArray('BuildRadar')),
      (this.buildRefinery = ini.getArray('BuildRefinery')),
      (this.buildTech = ini.getArray('BuildTech')),
      (this.buildWeapons = ini.getArray('BuildWeapons')),
      (this.defenseLimit = ini.getNumber('DefenseLimit', 40)),
      (this.defenseRatio = ini.getFixed('DefenseRatio', 0.4)),
      (this.refineryLimit = ini.getNumber('RefineryLimit', 4)),
      (this.refineryRatio = ini.getFixed('RefineryRatio', 0.16)),
      (this.tiberiumFarScan = ini.getNumber('TiberiumFarScan', 50)),
      (this.tiberiumNearScan = ini.getNumber('TiberiumNearScan', 5)),
      (this.warLimit = ini.getNumber('WarLimit', 2)),
      (this.warRatio = ini.getFixed('WarRatio', 0.1)));
  }
}
__export_AiRules = i;
export { __export_AiRules as AiRules };
