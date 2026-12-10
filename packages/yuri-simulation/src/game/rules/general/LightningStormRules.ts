import type { IniValueReader } from '../IniValueReader';

let __export_LightningStormRules: typeof i;
class i {
  deferment!: number;
  damage!: number;
  duration!: number;
  warhead!: string;
  hitDelay!: number;
  scatterDelay!: number;
  cellSpread!: number;
  separation!: number;

  readIni(ini: Pick<IniValueReader, 'getString' | 'getNumber'>): this {
    return (
      (this.deferment = ini.getNumber('LightningDeferment')),
      (this.damage = ini.getNumber('LightningDamage')),
      (this.duration = ini.getNumber('LightningStormDuration')),
      (this.warhead = ini.getString('LightningWarhead')),
      (this.hitDelay = ini.getNumber('LightningHitDelay')),
      (this.scatterDelay = ini.getNumber('LightningScatterDelay')),
      (this.cellSpread = ini.getNumber('LightningCellSpread')),
      (this.separation = ini.getNumber('LightningSeparation')),
      this
    );
  }
}
__export_LightningStormRules = i;
export { __export_LightningStormRules as LightningStormRules };
