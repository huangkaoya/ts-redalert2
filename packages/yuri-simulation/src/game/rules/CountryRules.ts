import { IniSection } from '../../data/IniSection';
import { loadingScreenFieldsByKey } from './CountryPresentation';
import { SideType } from '../SideType';
import { readNativeFloat } from '../ai/NativeHouseDifficulty';

export interface CountryRulesLike {
  id: string | number;
  side: SideType;
  name: string;
  multiplay: boolean;
  multiplayPassive: boolean;
  incomeMultiplier?: number;
  veteranAircraft: string[];
  veteranInfantry: string[];
  veteranUnits: string[];
}

export interface CountryLoadingScreenText {
  name?: string;
  brief?: string;
  specialName?: string;
}

let __export_CountryRules: typeof a;
const sideByName = new Map()
  .set('gdi', SideType.GDI)
  .set('nod', SideType.Nod)
  .set('civilian', SideType.Civilian)
  .set('mutant', SideType.Mutant)
  .set('thirdside', SideType.ThirdSide);
const defaultUiTooltips = new Map([
    ['Americans', 'STT:PlayerSideAmerica'],
    ['Alliance', 'STT:PlayerSideKorea'],
    ['French', 'STT:PlayerSideFrance'],
    ['Germans', 'STT:PlayerSideGermany'],
    ['British', 'STT:PlayerSideBritain'],
    ['Africans', 'STT:PlayerSideLibya'],
    ['Arabs', 'STT:PlayerSideIraq'],
    ['Confederation', 'STT:PlayerSideCuba'],
    ['Russians', 'STT:PlayerSideRussia'],
    ['YuriCountry', 'STT:PlayerSideYuriCountry'],
  ]);
class a implements CountryRulesLike {
  /** Runtime stores the numeric country index from rules; typed to match that. */
  id: string | number;
  side!: SideType;
  name!: string;
  uiName!: string;
  uiTooltip!: string | undefined;
  loadingScreenText: CountryLoadingScreenText = {};
  multiplay!: boolean;
  multiplayPassive!: boolean;
  incomeMultiplier = 1;
  veteranAircraft!: string[];
  veteranInfantry!: string[];
  veteranUnits!: string[];

  constructor(id: string | number) {
    this.id = id;
  }
  readIni(ini: IniSection): void {
    this.name = ini.name;
    this.uiName = ini.getString('UIName') || `Name:${ini.name}`;
    this.uiTooltip = ini.getString('MenuText.Status') || ini.getString('UITooltip') || defaultUiTooltips.get(this.name);
    this.loadingScreenText = {};
    for (const [key, value] of ini.entries) {
      const field = loadingScreenFieldsByKey.get(key.toLowerCase());
      if (field && typeof value === 'string' && value.trim()) this.loadingScreenText[field] = value.trim();
    }
    var sideName = ini.getString('Side');
    if (!sideName) throw new Error(`Missing Side for country "${this.name}"`);
    // Westwood INI identifiers are case-insensitive. Legacy campaign Mods do
    // serialize variants such as Side=NOD (ATHSE SOV04); rejecting that while
    // accepting Side=Nod makes an otherwise valid country catalog unloadable.
    var side = sideByName.get(sideName.toLowerCase());
    if (void 0 === side) throw new Error(`Unknown side "${sideName}" for country "${this.name}"`);
    ((this.side = side),
      (this.multiplay = ini.getBool('Multiplay')),
      (this.multiplayPassive = ini.getBool('MultiplayPassive')),
      (this.incomeMultiplier = readNativeFloat(ini, 'IncomeMult')),
      (this.veteranAircraft = ini.getArray('VeteranAircraft')),
      (this.veteranInfantry = ini.getArray('VeteranInfantry')),
      (this.veteranUnits = ini.getArray('VeteranUnits')));
  }
}
__export_CountryRules = a;
export { __export_CountryRules as CountryRules };
