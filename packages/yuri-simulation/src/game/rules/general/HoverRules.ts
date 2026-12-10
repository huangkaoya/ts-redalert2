import type { IniValueReader } from '../IniValueReader';

let __export_HoverRules: typeof i;
class i {
  height!: number;
  dampen!: number;
  bob!: number;
  boost!: number;
  acceleration!: number;
  brake!: number;

  readIni(ini: Pick<IniValueReader, 'getNumber'>): this {
    return (
      (this.height = ini.getNumber('HoverHeight')),
      (this.dampen = ini.getNumber('HoverDampen')),
      (this.bob = ini.getNumber('HoverBob')),
      (this.boost = ini.getNumber('HoverBoost')),
      (this.acceleration = ini.getNumber('HoverAcceleration')),
      (this.brake = ini.getNumber('HoverBrake')),
      this
    );
  }
}
__export_HoverRules = i;
export { __export_HoverRules as HoverRules };
