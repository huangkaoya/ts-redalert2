import type { IniValueReader } from '../IniValueReader';

let __export_PrismRules: typeof i;
class i {
  type: string | undefined;
  supportHeight: number | undefined;
  supportMax: number | undefined;
  supportModifier: number | undefined;

  readIni(ini: Pick<IniValueReader, 'getString' | 'getNumber'>): this {
    return (
      (this.type = ini.getString('PrismType')),
      (this.supportHeight = ini.getNumber('PrismSupportHeight')),
      (this.supportMax = ini.getNumber('PrismSupportMax')),
      (this.supportModifier = ini.getNumber('PrismSupportModifier', 1)),
      this
    );
  }
}
__export_PrismRules = i;
export { __export_PrismRules as PrismRules };
