import { ObjectType } from '../../engine/type/ObjectType';
import type { IniReaderSource, IniValueReader } from './IniValueReader';

let __export_ObjectRules: typeof r;
class r {
  static IMAGE_NONE = 'none';
  type: ObjectType;
  ini: IniValueReader;
  index: number;
  generalRules: unknown;
  alphaImage: string | undefined;
  alternateArcticArt: boolean | undefined;
  crushable: boolean | undefined;
  crushSound: string | undefined;
  dontScore: boolean | undefined;
  insignificant: boolean | undefined;
  legalTarget: boolean | undefined;
  noShadow: boolean | undefined;
  uiName: string | undefined;

  static iniSpeedToLeptonsPerTick(speed: number, ticks: number): number {
    return Math.min(256, (256 * speed) / ticks);
  }
  static iniRotToDegsPerTick(rotation: number): number {
    return (rotation / 256) * 360;
  }
  constructor(type: ObjectType, ini: IniReaderSource, index = -1, generalRules: unknown = undefined) {
    ((this.type = type), (this.ini = ini), (this.index = index), (this.generalRules = generalRules), this.parse());
  }
  parse(): void {
    ((this.alphaImage = this.ini.getString('AlphaImage') || void 0),
      (this.alternateArcticArt = this.ini.getBool('AlternateArcticArt')),
      (this.crushable = this.ini.getBool('Crushable', this.type === ObjectType.Infantry)),
      (this.crushSound = this.ini.getString('CrushSound') || void 0),
      (this.dontScore = this.ini.getBool('DontScore')),
      (this.insignificant = this.ini.getBool('Insignificant')),
      (this.legalTarget = this.ini.getBool('LegalTarget', !0)),
      (this.noShadow = this.ini.getBool('NoShadow')),
      (this.uiName = this.ini.getString('UIName')));
  }
  get name(): string {
    return this.ini.name;
  }
  get imageName(): string {
    let imageName = this.ini.getString('Image');
    return ((imageName && 'null' !== imageName) || (imageName = this.name), imageName);
  }
}
__export_ObjectRules = r;
export { __export_ObjectRules as ObjectRules };
