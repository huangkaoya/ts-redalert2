import { SpeedType } from '../type/SpeedType';
import type { IniValueReader } from './IniValueReader';

let __export_LandRules: typeof r;
class r {
  speedModifiers: Map<SpeedType | string, number>;
  buildable: boolean | undefined;

  constructor() {
    this.speedModifiers = new Map();
  }
  readIni(ini: Pick<IniValueReader, 'entries' | 'getBool' | 'getNumber'>): this {
    return (
      (this.buildable = ini.getBool('Buildable', !1)),
      [...ini.entries.keys()].forEach((key) => {
        const speedType = SpeedType[key as keyof typeof SpeedType];
        if (typeof speedType === 'string' || speedType === undefined) return;
        this.speedModifiers.set(speedType, ini.getNumber(key));
      }),
      this
    );
  }
  getSpeedModifier(speedType: SpeedType): number {
    if (speedType === SpeedType.Foot && 0 === this.speedModifiers.get(SpeedType.Track)) return 0;
    let modifier = this.speedModifiers.get(speedType);
    return (
      void 0 === modifier && (modifier = 1),
      speedType !== SpeedType.Track && speedType !== SpeedType.Wheel && 0 < modifier && (modifier = 1),
      modifier
    );
  }
}
__export_LandRules = r;
export { __export_LandRules as LandRules };
