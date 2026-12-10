import type { IniFile } from '../../data/IniFile';
import { SideType } from '../../game/SideType';

export enum EvaPriority { Low, Normal, Important, Critical }
export type EvaSpec = { text: string; sound: string; priority: EvaPriority; queue: boolean };

const sideVoices = new Map<SideType, string>().set(SideType.GDI, 'Allied').set(SideType.Nod, 'Russian').set(SideType.ThirdSide, 'Yuri');

let __export_EvaSpecs: typeof i;
class i {
  sideType: SideType;
  specs: Map<string, EvaSpec>;
  constructor(sideType: SideType) {
    ((this.sideType = sideType), (this.specs = new Map()));
  }
  readIni(ini: IniFile): this {
    const dialogList = ini.getSection('DialogList');
    if (!dialogList) throw new Error('Missing eva.ini [DialogList] section');
    const ids = new Set(dialogList.entries.values());
    const voice = sideVoices.get(this.sideType);
    if (!voice) throw new Error(`Unhandled side type "${SideType[this.sideType]}"`);
    for (const id of ids)
      if (id) {
        const section = ini.getSection(id as string);
        section
          ? this.specs.set(id as string, { text: section.getString('Text'), sound: section.getString(voice), priority: section.getEnum('Priority', EvaPriority, EvaPriority.Normal, !0), queue: 'queue' === section.getString('Type').trim().toLowerCase() })
          : console.warn(`Missing eva section [${id}]`);
      }
    return this;
  }
  getSpec(id: string): EvaSpec | undefined { return this.specs.get(id); }
}
__export_EvaSpecs = i;
export { __export_EvaSpecs as EvaSpecs };
