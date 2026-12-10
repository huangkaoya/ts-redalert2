import { IniFile } from '../../../../data/IniFile';
import { IOError } from '../../../../data/vfs/IOError';
import { RealFileSystemDir } from '../../../../data/vfs/RealFileSystemDir';
import { VirtualFile } from '../../../../data/vfs/VirtualFile';
import { ArchiveExtractionError } from '../../../../engine/gameRes/importError/ArchiveExtractionError';
import { InvalidArchiveError } from '../../../../engine/gameRes/importError/InvalidArchiveError';
import type { SevenZipModule } from '7z-wasm';
import { readSevenZipExtractedBytes } from '../../../../runtime/readSevenZipFile';
import type { SevenZipFsDirectoryNode } from '../../../../runtime/SevenZipTypes';
import { sleep } from '../../../../util/time';
import type { MessageBoxPromptApi } from '../../../component/MessageBoxTypes';
import { BadModArchiveError } from './BadModArchiveError';
import { DuplicateModError } from './DuplicateModError';
import { ModManager } from './ModManager';
import { ModMeta } from './ModMeta';

type ModImportProgressHandler = (message: string) => void;

let __export_ModImporter: typeof M;
class M {
  static modFileExtensions: string[];

  strings: StringLookup;
  messageBoxApi: MessageBoxPromptApi;
  storage: Pick<StorageManager, 'estimate'> | undefined;

  constructor(e: StringLookup, t: MessageBoxPromptApi, i?: Pick<StorageManager, 'estimate'>) {
    ((this.strings = e), (this.messageBoxApi = t), (this.storage = i));
  }
  async import(e: File, s: RealFileSystemDir, a: boolean, n: ModImportProgressHandler): Promise<ModMeta | undefined> {
    let o = this.strings,
      i: number | undefined,
      r: { message?: string } | undefined,
      l: SevenZipModule;
    try {
      const { default: createSevenZip } = await import('../../../../runtime/7z-wasm');
      l = await createSevenZip({
        quit: (code, exitStatus) => {
          i = code;
          r = { message: exitStatus.message };
        },
      });
    } catch (e) {
      if (e instanceof WebAssembly.RuntimeError)
        throw new IOError("Couldn't load 7z-wasm", {
          cause: e,
        });
      throw e;
    }
    (n(o.get('ts:import_loading_archive')), l.FS.chdir('/tmp'));
    var t = e.name;
    try {
      var c = await e.arrayBuffer(),
        f = l.FS.open(t, 'w+');
      (l.FS.write(f, new Uint8Array(c), 0, c.byteLength, 0, !0), l.FS.close(f));
    } catch (e) {
      if (e instanceof DOMException)
        throw new IOError(`File "${t}" could not be read (${e.name})`, {
          cause: e,
        });
      throw e;
    }
    if ((n(o.get('ts:import_extracting_archive')), await sleep(100), l.callMain(['x', '-ssc-', '-x!*/', t, '*.*']), i)) {
      if (1 !== i)
        throw new InvalidArchiveError('7-Zip exited with code ' + i, {
          cause: r,
        });
      if (r?.message?.match(/out of memory|allocation/i))
        throw new RangeError('Out of memory', {
          cause: r,
        });
      throw new ArchiveExtractionError('Archive extraction failed with code ' + i, {
        cause: r,
      });
    }
    l.FS.unlink(t);
    let u = l.FS.lookupPath(l.FS.cwd()).node as SevenZipFsDirectoryNode,
      d = Object.keys(u.contents),
      g = new ModMeta();
    const h = () => {
      (({ node: u } = l.FS.lookupPath(l.FS.cwd()) as { node: SevenZipFsDirectoryNode }), (d = Object.keys(u.contents)));
      for (const e of d) l.FS.unlink(e);
    };
    let m = 0;
    for (const e of d) m += l.FS.stat(e).size;
    if (this.storage?.estimate) {
      const e = await this.storage.estimate().catch((e) => {
        console.warn("Couldn't get storage estimate", [e]);
      });
      if (e && e.quota && e.usage) {
        const t = e.quota - e.usage;
        if (t < m + 1048576)
          return (
            await this.messageBoxApi.alert(
              o.get('GUI:InstallModStorageFull', t / 1024 / 1024, m / 1024 / 1024),
              o.get('GUI:OK'),
            ),
            void h()
          );
      }
    }
    try {
      const t = await s.listEntries();
      let i: string | undefined;
      if (d.includes(ModManager.modMetaFileName)) {
        const e = this.readFileFromEmFs(l.FS, ModManager.modMetaFileName);
        try {
          g.fromIniFile(new IniFile(e.readAsString('utf-8')));
        } catch (_e) {
          throw new BadModArchiveError('Mod meta file is invalid');
        }
        if (((i = g.id), !a && t.find((e) => e.toLowerCase() === i)))
          throw new DuplicateModError(`A mod with the id "${g.id}" already exists`);
      } else {
        if (!d.some((e) => M.modFileExtensions.includes(u.contents[e].name.toLowerCase().split('.').pop() as string)))
          throw new BadModArchiveError("Archive doesn't contain a valid mod");
        if (
          !(await this.messageBoxApi.confirm(
            this.strings.get('GUI:ImportModUnsupportedWarn'),
            this.strings.get('GUI:Continue'),
            this.strings.get('GUI:Cancel'),
          ))
        )
          return void h();
        if (((i = await this.promptFolderName(t)), !i)) return void h();
        ((g.id = i), (g.name = i));
      }
      let r = await s.getOrCreateDirectory(i!);
      for await (const e of r.getFileHandles()) await r.deleteFile(e.name);
      for (const e of d) {
        n(o.get('ts:import_importing', e));
        try {
          const t = this.readFileFromEmFs(l.FS, e);
          await r.writeFile(t);
        } catch (e) {
          throw (await s.deleteDirectory(r.name, !0), e);
        } finally {
          l.FS.unlink(e);
        }
      }
    } finally {
      h();
    }
    return g;
  }
  async promptFolderName(e: string[]): Promise<string | undefined> {
    let t = this.strings,
      i: string | undefined;
    for (;;) {
      if (
        ((i = await this.messageBoxApi.prompt(
          t.get('GUI:ImportModFolderPrompt'),
          t.get('GUI:Ok'),
          t.get('GUI:Cancel'),
        )),
        !i)
      )
        return;
      if (i.match(ModManager.modIdRegex)) {
        if (!e.some((e) => e.toLowerCase() === i)) break;
        await this.messageBoxApi.alert(t.get('GUI:ImportModFolderExists'), t.get('GUI:Ok'));
      } else await this.messageBoxApi.alert(t.get('GUI:ImportModFolderBadName'), t.get('GUI:Ok'));
    }
    return i;
  }
  readFileFromEmFs(e: SevenZipModule['FS'], t: string): VirtualFile {
    return VirtualFile.fromBytes(readSevenZipExtractedBytes(e, t), t.slice(t.lastIndexOf('/') + 1));
  }
}
__export_ModImporter = M;
(M.modFileExtensions = ['ini', 'mix']);
export { __export_ModImporter as ModImporter };
