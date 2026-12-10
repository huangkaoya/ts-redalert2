import type { IniValueReader } from './IniValueReader';

let __export_ElevationModelRules: typeof i;
class i {
  increment: number | undefined;
  incrementBonus: number | undefined;
  bonusCap: number | undefined;

  readIni(ini: Pick<IniValueReader, 'getNumber'>): this {
    return (
      (this.increment = ini.getNumber('ElevationIncrement')),
      (this.incrementBonus = ini.getNumber('ElevationIncrementBonus', 1)),
      (this.bonusCap = ini.getNumber('ElevationBonusCap')),
      this
    );
  }
  getBonus(height: number, baseHeight: number): number {
    return height <= baseHeight
      ? 0
      : Math.min(this.bonusCap!, Math.floor((height - baseHeight) / this.increment!)) * this.incrementBonus!;
  }
}
__export_ElevationModelRules = i;
export { __export_ElevationModelRules as ElevationModelRules };
