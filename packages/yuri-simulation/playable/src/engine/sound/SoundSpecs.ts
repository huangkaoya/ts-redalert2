import { SoundSpec } from './SoundSpec';
import type { SoundSpecLike } from './SoundSpec';
import type { IniFile } from '../../data/IniFile';
import type { IniSection } from '../../data/IniSection';

export enum SoundType { Global, Normal, Screen, Local, Player, Unshroud, Shroud }
export enum SoundPriority { Lowest, Low, Normal, High, Critical }
export enum SoundControl { All, Loop, Random, Predelay, Interrupt, Attack, Decay, Ambient }

export interface SoundSpecDefaults {
  minVolume: number;
  range: number;
  volume: number;
  limit: number;
  type: SoundType[];
  priority: SoundPriority;
}

export type SoundIniSection = Pick<
  IniSection,
  | 'name'
  | 'entries'
  | 'has'
  | 'getNumber'
  | 'getArray'
  | 'getNumberArray'
  | 'getEnum'
  | 'getEnumArray'
>;

export type SoundIniFile = Pick<IniFile, 'getSection'>;

let __export_SoundSpecs: typeof r;
class r {
  ini: SoundIniFile;
  specs: Map<string, SoundSpecLike>;
  defaults: SoundSpecDefaults | undefined;
  constructor(e: SoundIniFile) { ((this.ini = e), (this.specs = new Map()), this.parse()); }
  parse(): void {
    let t = this.ini.getSection('Defaults');
    if (t) {
      this.defaults = { minVolume: t.getNumber('MinVolume'), range: t.getNumber('Range'), volume: t.getNumber('Volume'), limit: t.getNumber('Limit'), type: t.getEnumArray('Type', SoundType, /\s+/, [], !0), priority: t.getEnum('Priority', SoundPriority, SoundPriority.Normal, !0) };
      let e = this.ini.getSection('SoundList');
      var i, r;
      if (e)
        for (i of new Set(e.entries.values()))
          typeof i === 'string' &&
            i &&
            ((r = this.ini.getSection(i))
              ? this.specs.set(i.toLowerCase(), new SoundSpec().read(r, this.defaults))
              : console.warn(`Missing sound section [${i}]`));
      else console.warn('Missing sound [SoundList] section. Sounds will not be played.');
    } else console.warn('Missing sound [Defaults] section. Sounds will not be played.');
  }
  getSpec(name: string): SoundSpecLike | undefined { return this.specs.get(name.toLowerCase()); }
  getAll(): SoundSpecLike[] { return [...this.specs.values()]; }
}
__export_SoundSpecs = r;
export { __export_SoundSpecs as SoundSpecs };
