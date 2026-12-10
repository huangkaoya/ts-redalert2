import { SideType } from '../../SideType';
import type { IniValueReader } from '../IniValueReader';

export interface ParadropSquadEntry {
  inf: string;
  num: number;
}

let __export_ParadropRules: typeof r;
class r {
  allyParaDrop: ParadropSquadEntry[] | undefined;
  amerParaDrop: ParadropSquadEntry[] | undefined;
  sovParaDrop: ParadropSquadEntry[] | undefined;
  yuriParaDrop: ParadropSquadEntry[] | undefined;
  paradropPlane: string | undefined;
  paradropRadius: number | undefined;

  readIni(ini: Pick<IniValueReader, 'getArray' | 'getNumberArray' | 'getString' | 'getNumber'>): this {
    if (
      ((this.allyParaDrop = this.readParadropSquad(
        ini.getArray('AllyParaDropInf'),
        ini.getNumberArray('AllyParaDropNum'),
        'Ally',
      )),
      (this.amerParaDrop = this.readParadropSquad(
        ini.getArray('AmerParaDropInf'),
        ini.getNumberArray('AmerParaDropNum'),
        'Amer',
      )),
      (this.sovParaDrop = this.readParadropSquad(
        ini.getArray('SovParaDropInf'),
        ini.getNumberArray('SovParaDropNum'),
        'Sov',
      )),
      (this.yuriParaDrop = this.readParadropSquad(
        ini.getArray('YuriParaDropInf'),
        ini.getNumberArray('YuriParaDropNum'),
        'Yuri',
      )),
      // RA2's executable carries PDPLANE as the native fallback. The shipping
      // rules.ini and established total conversions can therefore omit the
      // optional key while still using the stock transport aircraft.
      (this.paradropPlane = ini.getString('ParadropPlane', 'PDPLANE')),
      !this.paradropPlane)
    )
      throw new Error('Unable to resolve rules [General]->ParadropPlane');
    return ((this.paradropRadius = ini.getNumber('ParadropRadius')), this);
  }
  readParadropSquad(infantry: string[], counts: number[], side: string): ParadropSquadEntry[] {
    if (infantry.length !== counts.length)
      throw new RangeError(`${side}ParaDropInf/Num size mismatch (${infantry.length}, ${counts.length})`);
    let entries: ParadropSquadEntry[] = [];
    for (let index = 0; index < infantry.length; ++index)
      0 < counts[index] &&
        entries.push({
          inf: infantry[index],
          num: counts[index],
        });
    return entries;
  }
  getParadropSquads(side: SideType): ParadropSquadEntry[] | undefined {
    switch (side) {
      case SideType.GDI:
        return this.allyParaDrop;
      case SideType.Nod:
        return this.sovParaDrop;
      case SideType.ThirdSide:
        return this.yuriParaDrop;
      default:
        throw new Error(`Unhandled side type "${side}"`);
    }
  }
}
__export_ParadropRules = r;
export { __export_ParadropRules as ParadropRules };
