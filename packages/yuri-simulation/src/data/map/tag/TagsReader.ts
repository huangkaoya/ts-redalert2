import type { IniSection } from '../../IniSection';
import { Tag } from './Tag';
import { TagRepeatType } from './TagRepeatType';

export class TagsReader {
  read(section: IniSection): Tag[] {
    const tags: Tag[] = [];
    for (const [id, value] of section.entries) {
      const tagValue = value as string;
      const fields = tagValue.split(',');
      if (fields.length < 3) {
        console.warn(`Invalid tag ${id}=${tagValue}. Skipping.`);
        continue;
      }

      const repeatType = Number(fields[0]) as TagRepeatType;
      if (TagRepeatType[repeatType] === undefined) {
        console.warn(`Invalid repeat value ${repeatType} for tag id ${id}. Skipping.`);
        continue;
      }

      tags.push({
        id,
        repeatType,
        name: fields[1],
        triggerId: fields[2],
      });
    }
    return tags;
  }
}
