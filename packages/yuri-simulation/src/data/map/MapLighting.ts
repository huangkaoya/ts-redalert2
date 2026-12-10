import type { IniSection } from '../IniSection';

export class MapLighting {
  level = 0;
  ambient = 1;
  red = 1;
  green = 1;
  blue = 1;
  ground = 0;
  forceTint = false;

  read(section: IniSection, prefix: '' | 'Ion' = ''): this {
    // These defaults are the ordinary and Ion profiles reset by ScenarioClass.
    const ion = prefix === 'Ion';
    this.level = section.getNumber(prefix + 'Level', ion ? 0 : 0.008);
    this.ambient = section.getNumber(prefix + 'Ambient', ion ? 0.87 : 1);
    this.red = section.getNumber(prefix + 'Red', ion ? 0.3 : 1);
    this.green = section.getNumber(prefix + 'Green', ion ? 0.4 : 1);
    this.blue = section.getNumber(prefix + 'Blue', ion ? 0.75 : 1);
    this.ground = section.getNumber(prefix + 'Ground', ion ? 0 : 0.05);
    return this;
  }

  copy(other: MapLighting): this {
    this.level = other.level;
    this.ambient = other.ambient;
    this.red = other.red;
    this.green = other.green;
    this.blue = other.blue;
    this.ground = other.ground;
    this.forceTint = other.forceTint;
    return this;
  }
}
