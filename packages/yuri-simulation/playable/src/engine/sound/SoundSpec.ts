import { SoundControl, SoundPriority, SoundType } from './SoundSpecs';
import type { SoundIniSection, SoundSpecDefaults } from './SoundSpecs';

export interface MinMaxPair { min: number; max: number; }
export interface SoundSpecLike {
  name: string;
  control: Set<SoundControl>;
  sounds: string[];
  volume: number;
  delay: MinMaxPair | undefined;
  priority: SoundPriority;
  type: SoundType[];
  fShift: MinMaxPair | undefined;
  limit: number;
  loop: number;
  range: number;
  minVolume: number;
  vShift: MinMaxPair | undefined;
  attack: number;
  decay: number;
}

let __export_SoundSpec: typeof i;
class i {
  name!: string;
  control!: Set<SoundControl>;
  sounds!: string[];
  volume!: number;
  delay: MinMaxPair | undefined;
  priority!: SoundPriority;
  type!: SoundType[];
  fShift: MinMaxPair | undefined;
  limit!: number;
  loop!: number;
  range!: number;
  minVolume!: number;
  vShift: MinMaxPair | undefined;
  attack!: number;
  decay!: number;

  read(e: SoundIniSection, t: SoundSpecDefaults): this {
    let i = e.getNumber('Range', t.range);
    var r: SoundType | undefined;
    return (
      -2 === i && (i = Number.POSITIVE_INFINITY),
      (this.name = e.name),
      (this.control = new Set(e.getEnumArray('Control', SoundControl, /\s+/, [], !0))),
      (this.sounds = e.getArray('Sounds', /\s+/).map((e) => e.replace(/^\$/, ''))),
      (this.volume = e.has('Volume') ? e.getNumber('Volume', t.volume) : e.getNumber('volume', t.volume)),
      (this.delay = this.createMinMaxPair(e.getNumberArray('Delay', /\s+/, []))),
      (this.priority = e.getEnum('Priority', SoundPriority, t.priority, !0)),
      (this.type = e.getEnumArray('Type', SoundType, /\s+/, t.type, !0)),
      this.type.some((e) => [SoundType.Screen, SoundType.Local, SoundType.Global].includes(e)) ||
        ((r = t.type.find((e) => [SoundType.Screen, SoundType.Local, SoundType.Global].includes(e))) && this.type.push(r)),
      (this.fShift = this.createMinMaxPair(e.getNumberArray('FShift', /\s+/, []))),
      (this.limit = e.getNumber('Limit', t.limit)),
      (this.loop = e.getNumber('Loop')),
      (this.range = i),
      (this.minVolume = e.getNumber('MinVolume', t.minVolume)),
      (this.vShift = this.createMinMaxPair(e.getNumberArray(e.has('Vshift') ? 'Vshift' : 'VShift', /\s+/, []))),
      (this.attack = e.getNumber('Attack')),
      (this.decay = e.getNumber('Decay')),
      this
    );
  }
  createMinMaxPair(i: number[]): MinMaxPair | undefined {
    if (i.length) {
      let [e, t] = i;
      return (void 0 === t && (t = e), { min: e, max: t });
    }
    return undefined;
  }
}
__export_SoundSpec = i;
export { __export_SoundSpec as SoundSpec };
