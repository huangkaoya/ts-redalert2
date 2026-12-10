import { IniFile } from '../../../../data/IniFile';
import type { RealFileSystemDir } from '../../../../data/vfs/RealFileSystemDir';
import { RouteHelper } from '../../../../RouteHelper';
import { ResourceLoader } from '../../../../engine/ResourceLoader';
import { Mod } from './Mod';
import type { Mod as ModInstance } from './Mod';
import { ModMeta } from './ModMeta';

let __export_ModManager: typeof c;
class c {
  static remoteListFileName: string;
  static modMetaFileName: string;
  static modIdRegex: RegExp;

  location: Location;
  modDir: RealFileSystemDir;

  constructor(e: Location, t: RealFileSystemDir) {
      ((this.location = e), (this.modDir = t));
  }
  getModDir(): RealFileSystemDir {
      return this.modDir;
  }
  async buildModList(e: Iterable<ModMeta>, t?: Iterable<ModMeta>): Promise<ModInstance[]> {
      let i: ModInstance[] = [];
      let o = [...(t ?? [])];
      for (let a of e) {
        const r = o.findIndex((e) => e.id === a.id);
        const s = -1 !== r ? o.splice(r, 1)[0] : void 0;
        i.push(new Mod(a, s));
      }
      for (var r of o) i.push(new Mod(void 0, r));
      return i;
  }
  async listRemote(): Promise<ModMeta[]> {
      const payload = await new ResourceLoader('').loadJson(c.remoteListFileName);
      const mods = Array.isArray(payload)
        ? payload
        : payload && typeof payload === 'object' && Array.isArray((payload as { mods?: unknown }).mods)
          ? (payload as { mods: unknown[] }).mods
          : undefined;
      if (!mods) throw new Error(c.remoteListFileName + ' is missing the mods list');
      const result: ModMeta[] = [];
      for (const [index, entry] of mods.entries()) {
        try {
          result.push(new ModMeta().fromJson(entry));
        } catch (error) {
          console.warn(`Mod #${index} in ${c.remoteListFileName} is invalid`, error);
        }
      }
      return result;
  }
  async listLocal(): Promise<ModMeta[]> {
      let e: ModMeta[] = [];
      if (this.modDir)
        for await (var t of this.modDir.getEntries()) {
          const i = await this.loadModMeta(t);
          e.push(i);
        }
      return (e.sort((e, t) => e.name.localeCompare(t.name)), e);
  }
  async loadModMeta(i: string): Promise<ModMeta> {
      let r = new ModMeta();
      ((r.id = i), (r.name = i));
      try {
        let e = await this.modDir.getDirectory(i, !0),
          t = (await e.containsEntry(c.modMetaFileName)) ? await e.getRawFile(c.modMetaFileName) : void 0;
        if (t) {
          try {
            r.fromIniFile(new IniFile(await t.text()));
          } catch (e) {
            (console.warn(`Couldn't parse meta file in mod folder "${i}"`), (r.name = i));
          }
          r.id = i;
        }
      } catch (e) {
        console.warn(e);
      }
      return r;
  }
  async deleteModFiles(e: string): Promise<void> {
      (await this.modDir?.containsEntry(e)) && (await this.modDir.deleteDirectory(e, !0));
  }
  loadMod(e: string | undefined): void {
      let t = new URL(this.location.href);
      (e
        ? t.searchParams.set(RouteHelper.modQueryStringName, e)
        : t.searchParams.delete(RouteHelper.modQueryStringName),
        (this.location.href = t.href));
  }
}
__export_ModManager = c;
(c.remoteListFileName = 'mods.json'),
  (c.modMetaFileName = 'modcd.ini'),
  (c.modIdRegex = /^[a-z0-9-_]+$/i);
export { __export_ModManager as ModManager };
