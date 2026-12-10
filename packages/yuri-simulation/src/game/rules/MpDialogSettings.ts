import type { IniValueReader } from './IniValueReader';

let __export_MpDialogSettings: typeof i;
class i {
  minMoney!: number;
  money!: number;
  maxMoney!: number;
  moneyIncrement!: number;
  minUnitCount!: number;
  unitCount!: number;
  maxUnitCount!: number;
  crates!: boolean;
  gameSpeed!: number;
  mcvRedeploys!: boolean;
  shortGame!: boolean;
  superWeapons!: boolean;
  techLevel!: number;
  alliesAllowed!: boolean;
  allyChangeAllowed!: boolean;
  mustAlly!: boolean;
  bridgeDestruction!: boolean;
  multiEngineer!: boolean;

  readIni(ini: Pick<IniValueReader, 'getNumber' | 'getBool'>): this {
    return (
      (this.minMoney = ini.getNumber('MinMoney')),
      (this.money = ini.getNumber('Money')),
      (this.maxMoney = ini.getNumber('MaxMoney')),
      (this.moneyIncrement = ini.getNumber('MoneyIncrement')),
      (this.minUnitCount = ini.getNumber('MinUnitCount')),
      (this.unitCount = ini.getNumber('UnitCount')),
      (this.maxUnitCount = ini.getNumber('MaxUnitCount')),
      (this.crates = ini.getBool('Crates')),
      (this.gameSpeed = ini.getNumber('GameSpeed')),
      (this.mcvRedeploys = ini.getBool('MCVRedeploys')),
      (this.shortGame = ini.getBool('ShortGame')),
      (this.superWeapons = ini.getBool('SuperWeapons')),
      (this.techLevel = ini.getNumber('TechLevel')),
      (this.alliesAllowed = ini.getBool('AlliesAllowed', !0)),
      (this.allyChangeAllowed = ini.getBool('AllyChangeAllowed', !0)),
      (this.mustAlly = ini.getBool('MustAlly')),
      (this.bridgeDestruction = ini.getBool('BridgeDestruction', !0)),
      (this.multiEngineer = ini.getBool('MultiEngineer')),
      this
    );
  }
}
__export_MpDialogSettings = i;
export { __export_MpDialogSettings as MpDialogSettings };
