import { IniSection, type IniJsonObject } from './IniSection';
import { IniParser } from './IniParser';
import * as VirtualFileModule from './vfs/VirtualFile';

type VirtualFileLike = {
  readAsString(): string;
};

type VirtualFileConstructor = {
  new (...args: never[]): VirtualFileLike;
};

const VirtualFile = VirtualFileModule.VirtualFile as VirtualFileConstructor;

export class IniFile {
  sections = new Map<string, IniSection>();

  constructor(source?: VirtualFileLike | IniJsonObject | string) {
    if (source instanceof VirtualFile) this.fromVirtualFile(source);
    else if (typeof source === 'object') this.fromJson(source as IniJsonObject);
    else if (typeof source === 'string') this.fromString(source);
  }

  fromVirtualFile(file: VirtualFileLike) {
    return this.fromString(file.readAsString());
  }

  fromString(text: string) {
    return this.fromJson(new IniParser().parse(text));
  }

  fromJson(json: IniJsonObject) {
    for (const sectionName in json) {
      if (!json.hasOwnProperty(sectionName)) continue;
      const section = new IniSection(sectionName).fromJson(json[sectionName] as IniJsonObject);
      this.sections.set(sectionName, section);
    }
    return this;
  }

  toString() {
    const sections: string[] = [];
    for (const section of this.sections.values()) sections.push(section.toString());
    return sections.join('\r\n');
  }

  clone() {
    const clone = new IniFile();
    this.sections.forEach((section, name) => {
      clone.sections.set(name, section.clone());
    });
    return clone;
  }

  getOrCreateSection(name: string) {
    let section = this.sections.get(name);
    if (!section) {
      section = new IniSection(name);
      this.sections.set(name, section);
    }
    return section;
  }

  getSection(name: string) {
    const directSection = this.sections.get(name);
    if (directSection || !name.includes('.')) return directSection;

    const path = new IniParser().dotSplit(name);
    let section = this.sections.get(path.shift()!);
    for (const part of path) section = section?.getSection(part);
    return section;
  }

  getOrderedSections() {
    return [...this.sections.values()];
  }

  mergeWith(file: IniFile) {
    file.sections.forEach((section, name) => {
      const targetSection = this.getOrCreateSection(name);
      targetSection.mergeWith(section);
    });
    return this;
  }
}
