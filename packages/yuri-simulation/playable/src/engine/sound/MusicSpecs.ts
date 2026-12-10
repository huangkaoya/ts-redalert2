import type { IniFile } from '../../data/IniFile';

export type MusicSpec = { name: string; sound: string; normal: boolean; repeat: boolean };

let __export_MusicSpecs: typeof i;
class i {
  ini: IniFile;
  specs: Map<string, MusicSpec>;

  constructor(ini: IniFile) {
    ((this.ini = ini), (this.specs = new Map()), this.parse());
  }
  parse(): void {
    const themes = this.ini.getSection('Themes');
    if (themes) {
      for (const themeId of themes.entries.values())
        if (themeId) {
          const section = this.ini.getSection(themeId as string);
          section
            ? (this.specs.set(themeId as string, {
                name: section.getString('Name'),
                sound: section.getString('Sound'),
                normal: section.getBool('Normal', !0),
                repeat: section.getBool('Repeat'),
              }))
            : console.warn(`Music section [${themeId}] not found. Skipping.`);
        }
    } else console.warn('[Themes] section missing. Music will not be played.');
  }
  getSpec(id: string): MusicSpec | undefined {
    return this.specs.get(id);
  }
  getAll(): MusicSpec[] {
    return [...this.specs.values()];
  }
}
__export_MusicSpecs = i;
export { __export_MusicSpecs as MusicSpecs };
