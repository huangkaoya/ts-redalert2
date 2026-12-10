import type { IniValueReader } from './IniValueReader';

let __export_RadiationRules: typeof i;
class i {
  radDurationMultiple: number | undefined;
  radApplicationDelay: number | undefined;
  radLevelMax: number | undefined;
  radLevelDelay: number | undefined;
  radLightDelay: number | undefined;
  radLevelFactor: number | undefined;
  radLightFactor: number | undefined;
  radTintFactor: number | undefined;
  radColor: number[] | undefined;
  radSiteWarhead: string | undefined;

  readIni(ini: Pick<IniValueReader, 'getNumber' | 'getNumberArray' | 'getString'>): void {
    ((this.radDurationMultiple = ini.getNumber('RadDurationMultiple')),
      (this.radApplicationDelay = ini.getNumber('RadApplicationDelay')),
      (this.radLevelMax = ini.getNumber('RadLevelMax')),
      (this.radLevelDelay = ini.getNumber('RadLevelDelay')),
      (this.radLightDelay = ini.getNumber('RadLightDelay')),
      (this.radLevelFactor = ini.getNumber('RadLevelFactor')),
      (this.radLightFactor = ini.getNumber('RadLightFactor')),
      (this.radTintFactor = ini.getNumber('RadTintFactor')),
      (this.radColor = ini.getNumberArray('RadColor')),
      (this.radSiteWarhead = ini.getString('RadSiteWarhead')));
  }
}
__export_RadiationRules = i;
export { __export_RadiationRules as RadiationRules };
