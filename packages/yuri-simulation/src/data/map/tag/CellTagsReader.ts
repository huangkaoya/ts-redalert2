import type { IniSection } from '../../IniSection';
import type { CellTag, CellTagCoords } from './CellTag';

export class CellTagsReader {
  read(section: IniSection, iniFormat: number): CellTag[] {
    const cellTags: CellTag[] = [];
    for (const [cell, tagId] of section.entries) {
      cellTags.push({
        tagId: tagId as string,
        coords: this.readCoords(Number(cell), iniFormat),
      });
    }
    return cellTags;
  }

  readCoords(cell: number, iniFormat: number): CellTagCoords {
    const divisor = iniFormat < 4 ? 128 : 1000;
    return {
      x: cell % divisor,
      y: Math.floor(cell / divisor),
    };
  }
}
