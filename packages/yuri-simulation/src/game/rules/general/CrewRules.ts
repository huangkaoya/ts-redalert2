import type { IniValueReader } from '../IniValueReader';

let __export_CrewRules: typeof i;
class i {
  alliedCrew: string | undefined;
  alliedSurvivorDivisor: number | undefined;
  crewEscape: number | undefined;
  sovietCrew: string | undefined;
  sovietSurvivorDivisor: number | undefined;
  survivorRate: number | undefined;
  thirdCrew: string | undefined;
  thirdSurvivorDivisor: number | undefined;

  readIni(ini: Pick<IniValueReader, 'getString' | 'getNumber'>): this {
    return (
      (this.alliedCrew = ini.getString('AlliedCrew')),
      (this.alliedSurvivorDivisor = ini.getNumber('AlliedSurvivorDivisor')),
      (this.crewEscape = ini.getNumber('CrewEscape')),
      (this.sovietCrew = ini.getString('SovietCrew')),
      (this.sovietSurvivorDivisor = ini.getNumber('SovietSurvivorDivisor')),
      (this.survivorRate = ini.getNumber('SurvivorRate')),
      (this.thirdCrew = ini.getString('ThirdCrew')),
      (this.thirdSurvivorDivisor = ini.getNumber('ThirdSurvivorDivisor')),
      this
    );
  }
}
__export_CrewRules = i;
export { __export_CrewRules as CrewRules };
