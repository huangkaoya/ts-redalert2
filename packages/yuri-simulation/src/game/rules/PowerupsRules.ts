import { UNSUPPORTED_POWERUP_TYPES } from '../trait/CrateGeneratorTrait';
import { PowerupType } from '../type/PowerupType';
import type { StringEntriesReader } from './IniValueReader';

export interface PowerupRule {
  type: PowerupType;
  probShares: number;
  animName: string | undefined;
  waterAllowed: boolean;
  data: string | undefined;
}

let __export_PowerupsRules: typeof i;
class i {
  powerups: PowerupRule[];

  constructor() {
    this.powerups = [];
  }
  readIni(ini: StringEntriesReader): this {
    for (var [name, rawValue] of ini.entries) {
      const value = typeof rawValue === 'string' ? rawValue : rawValue.join(',');
      let [probability, animationName, waterAllowed, data] = value.split(',');
      var probShares = Number(probability),
        type = PowerupType[name as keyof typeof PowerupType];
      void 0 !== type
        ? typeof type === 'number' &&
          UNSUPPORTED_POWERUP_TYPES.includes(type) ||
          this.powerups.push({
            type: type as PowerupType,
            probShares,
            animName: '<none>' !== animationName.toLowerCase() ? animationName : void 0,
            waterAllowed: 'yes' === waterAllowed,
            data,
          })
        : console.warn(`Unknown powerup "${name}". Skipping.`);
    }
    return this;
  }
}
__export_PowerupsRules = i;
export { __export_PowerupsRules as PowerupsRules };
