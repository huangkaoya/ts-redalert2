import { TheaterType } from '../../engine/TheaterType';
import { ObjectRules } from './ObjectRules';

export function testOccupationBit(subCell: number, occupationBits: number): boolean {
  switch (subCell) {
    case 0:
    case 1:
      return !0;
    case 2:
      return 0 != (occupationBits & OccupationBits.Right);
    case 3:
      return 0 != (occupationBits & OccupationBits.Left);
    case 4:
      return 0 != (occupationBits & OccupationBits.Bottom);
    default:
      throw new Error('Invalid subCell "' + subCell);
  }
}

export enum OccupationBits {
  All = 7,
  Right = 1,
  Left = 2,
  Bottom = 4,
}

let __export_TerrainRules: typeof TerrainRules;
class TerrainRules extends ObjectRules {
  animationRate!: number;
  animationProbability!: number;
  gate!: boolean;
  immune!: boolean;
  isAnimated!: boolean;
  snowOccupationBits!: number;
  spawnsTiberium!: boolean;
  strength!: number;
  radarInvisible!: boolean;
  temperateOccupationBits!: number;

  parse(): void {
    (super.parse(),
      (this.animationRate = this.ini.getNumber('AnimationRate')),
      (this.animationProbability = this.ini.getNumber('AnimationProbability')),
      (this.gate = this.ini.getBool('Gate')),
      (this.immune = this.ini.getBool('Immune')),
      (this.isAnimated = this.ini.getBool('IsAnimated')),
      (this.snowOccupationBits = this.normalizeOccupationBits(this.ini.getNumber('SnowOccupationBits', OccupationBits.All))),
      (this.spawnsTiberium = this.ini.getBool('SpawnsTiberium')),
      (this.strength = this.ini.getNumber('Strength')),
      (this.radarInvisible = this.ini.getBool('RadarInvisible')),
      (this.temperateOccupationBits = this.normalizeOccupationBits(
        this.ini.getNumber('TemperateOccupationBits', OccupationBits.All),
      )));
  }

  normalizeOccupationBits(occupationBits: number): number {
    return (occupationBits + 8 * Math.abs(Math.floor(occupationBits / 8))) % 8;
  }

  getOccupationBits(theaterType: TheaterType): number {
    return theaterType !== TheaterType.Snow ? this.temperateOccupationBits : this.snowOccupationBits;
  }

  getOccupiedSubCells(theaterType: TheaterType): number[] {
    const occupationBits = this.getOccupationBits(theaterType);
    const subCells = [0, 1, 2, 3, 4];
    if (occupationBits === OccupationBits.All) return subCells;
    const occupiedSubCells: number[] = [];
    for (const subCell of subCells) testOccupationBit(subCell, occupationBits) && occupiedSubCells.push(subCell);
    return occupiedSubCells;
  }
}
__export_TerrainRules = TerrainRules;
export { __export_TerrainRules as TerrainRules };
