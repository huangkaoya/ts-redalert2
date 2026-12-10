import type { Palette } from '../data/Palette';
import type { EngineTheaterSettings } from './EngineTypes';
import type { TmpFile } from '../data/TmpFile';
import type { TheaterType } from './TheaterType';
import { TileSets } from '../game/theater/TileSets';
import { PaletteType } from './type/PaletteType';

type TheaterTileSets = InstanceType<typeof TileSets>;

type TheaterSettings = Pick<
  EngineTheaterSettings,
  | 'isoPaletteName'
  | 'overlayPaletteName'
  | 'unitPaletteName'
  | 'libPaletteName'
  | 'extension'
  | 'newTheaterChar'
>;

interface TheaterIniSection {
  name: string;
  getNumber(name: string): number;
  getString(name: string): string;
}

interface TheaterIni {
  getOrderedSections(): TheaterIniSection[];
  getSection(name: string): TheaterIniSection | undefined;
}

interface PaletteLookup {
  get(fileName: string): Palette | undefined;
}

let __export_Theater: typeof i;
class i {
  type: TheaterType;
  settings: TheaterSettings;
  palettes: PaletteLookup;
  isoPalette: Palette;
  ovlPalette: Palette;
  unitPalette: Palette;
  animPalette: Palette;
  libPalette: Palette;
  tileSets: TheaterTileSets;

  static factory(e: TheaterType, t: TheaterIni, i: TheaterSettings, r: { get(fileName: string): TmpFile | undefined }, s: PaletteLookup): i {
    var a = s.get(i.isoPaletteName);
    if (!a) throw new Error(`Missing palette "${i.isoPaletteName}"`);
    var n = s.get(i.overlayPaletteName);
    if (!n) throw new Error(`Missing palette "${i.overlayPaletteName}"`);
    var o = s.get(i.unitPaletteName);
    if (!o) throw new Error(`Missing palette "${i.unitPaletteName}"`);
    var l = s.get('anim.pal');
    if (!l) throw new Error('Missing anim palette');
    var c = s.get(i.libPaletteName);
    if (!c) throw new Error('Missing lib palette ' + i.libPaletteName);
    let h = new TileSets(t);
    return (h.loadTileData(r, i.extension), new this(e, i, s, a, n, o, l, c, h));
  }
  constructor(
    e: TheaterType,
    t: TheaterSettings,
    i: PaletteLookup,
    r: Palette,
    s: Palette,
    a: Palette,
    n: Palette,
    o: Palette,
    l: TheaterTileSets,
  ) {
    ((this.type = e),
      (this.settings = t),
      (this.palettes = i),
      (this.isoPalette = r),
      (this.ovlPalette = s),
      (this.unitPalette = a),
      (this.animPalette = n),
      (this.libPalette = o),
      (this.tileSets = l));
  }
  getPalette(e: PaletteType, t?: string): Palette {
    switch (e) {
      case PaletteType.Anim:
        return this.animPalette;
      case PaletteType.Overlay:
        return this.ovlPalette;
      case PaletteType.Unit:
        return this.unitPalette;
      case PaletteType.Custom:
        if ('lib' === t) return this.libPalette;
        var i = this.palettes.get(t + '.pal');
        if (!i) throw new Error(`Custom palette "${t}" not found`);
        return i;
      default:
        PaletteType.Iso;
        return this.isoPalette;
    }
  }
}
__export_Theater = i;
export { __export_Theater as Theater };
