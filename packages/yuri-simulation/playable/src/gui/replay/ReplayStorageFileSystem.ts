import { VirtualFile } from '../../data/vfs/VirtualFile';
import { DataStream } from '../../data/DataStream';
import * as StorageQuotaErrorModule from '../../data/vfs/StorageQuotaError';
import { Replay } from '../../network/gamestate/Replay';
import * as ReplayStorageErrorModule from './ReplayStorageError';
import type { Sentry } from '../../util/Sentry';
import type {
  ReplayManifest,
  ReplayStorage,
  ReplayStorageEntry,
  ReplayStorageFileSystemDirectory,
  ReplayStorageData,
  SerializedReplay,
} from './ReplayStorageTypes';
import { generateReplayUuid } from './ReplayUuid';

type ReplayStorageSentry = Pick<Sentry, 'captureException'>;

let __export_ReplayStorageFileSystem: typeof d;
class d implements ReplayStorage {
  static manifestFileName: string;
  static unsavedReplayPrefix: string;
  dir: ReplayStorageFileSystemDirectory;
  sentry: ReplayStorageSentry | undefined;

  constructor(e: ReplayStorageFileSystemDirectory, t: ReplayStorageSentry | undefined) {
    ((this.dir = e), (this.sentry = t));
  }
  async getManifest(e = !1): Promise<ReplayManifest> {
    if (e) return await this.rebuildManifest();
    if (!(await this.dir.containsEntry(d.manifestFileName))) return [];
    const t = (await this.dir.openFile(d.manifestFileName)).readAsString('utf-8');
    if (!t.length) return [];
    try {
      return JSON.parse(t) as ReplayManifest;
    } catch (e) {
      return (
        console.error('Replay manifest is corrupt', e),
        this.sentry?.captureException(e),
        await this.deleteManifest(),
        await this.rebuildManifest()
      );
    }
  }
  async saveManifest(e: ReplayManifest): Promise<void> {
    const t = new DataStream();
    t.writeString(JSON.stringify(e), 'utf-8');
    const i = new VirtualFile(t, d.manifestFileName);
    try {
      await this.dir.writeFile(i);
    } catch (e) {
      if (e instanceof (StorageQuotaErrorModule.StorageQuotaError as new (...args: never[]) => Error)) throw e;
      throw new (ReplayStorageErrorModule.ReplayStorageError as new (message: string, options: { cause: unknown }) => Error)(
        `Failed to save manifest (${(e as Error).message})`,
        { cause: e },
      );
    }
  }
  async deleteManifest(): Promise<void> { await this.dir.deleteFile(d.manifestFileName); }
  async rebuildManifest(): Promise<ReplayManifest> {
    const r = await this.getManifest();
    let s = 0;
    for await (const e of this.dir.getEntries()) e.endsWith(Replay.extension) && s++;
    if (s === r.length) return r;
    console.info('Rebuilding replay index...');
    const a = new Map<string, { name: string; lastModified: number }>();
    for await (const e of this.dir.getRawFiles()) e.name.endsWith(Replay.extension) && a.set(e.name, e);
    const n: ReplayManifest = [];
    for (const i of r) {
      const e = this.getReplayFileName(i);
      a.has(e) && (n.push(i), a.delete(e));
    }
    if ((0 < r.length - n.length && console.info(`Removed ${r.length - n.length} orphaned entries from index`), a.size)) {
      for (const l of a.values())
        n.unshift({
          id: generateReplayUuid(),
          name: l.name.replace(d.unsavedReplayPrefix, '').replace(Replay.extension, ''),
          keep: !l.name.startsWith(d.unsavedReplayPrefix),
          timestamp: l.lastModified,
        });
      (n.sort((e, t) => (e.timestamp === t.timestamp ? e.name.localeCompare(t.name) : t.timestamp - e.timestamp)),
        console.info(`Added ${a.size} new entries to replay index`));
    }
    try { await this.saveManifest(n); } catch (e) {
      if (!(e instanceof (StorageQuotaErrorModule.StorageQuotaError as new (...args: never[]) => Error))) throw e;
      console.error('Failed to save rebuilt manifest because storage is full', e);
    }
    return (console.info('Rebuild finished.'), n);
  }
  async deleteAllReplays(): Promise<void> {
    for await (const e of this.dir.getEntries()) e.endsWith(Replay.extension) && (await this.dir.deleteFile(e));
    await this.deleteManifest();
  }
  async getReplayData(e: ReplayStorageEntry): Promise<ReplayStorageData> {
    const t = this.getReplayFileName(e);
    if (!(await this.dir.containsEntry(t))) throw new Error(`Replay file "${t}" not found.`);
    return await this.dir.getRawFile(t);
  }
  async hasReplayData(e: ReplayStorageEntry): Promise<boolean> { return await this.dir.containsEntry(this.getReplayFileName(e)); }
  async saveReplayData(e: ReplayStorageEntry, t: SerializedReplay): Promise<void> {
    const i = new DataStream();
    i.writeString(t, 'utf-8');
    const r = this.getReplayFileName(e);
    const s = new VirtualFile(i, r);
    try { await this.dir.writeFile(s); } catch (e) {
      if (e instanceof (StorageQuotaErrorModule.StorageQuotaError as new (...args: never[]) => Error)) throw e;
      const message = e instanceof TypeError ? `Failed to save replay file "${r}" (${e.message})` : `Failed to save replay file (${(e as Error).message})`;
      throw new (ReplayStorageErrorModule.ReplayStorageError as new (message: string, options: { cause: unknown }) => Error)(message, { cause: e });
    }
  }
  async deleteReplayData(e: ReplayStorageEntry): Promise<void> { await this.dir.deleteFile(this.getReplayFileName(e)); }
  getReplayFileName(e: ReplayStorageEntry): string { return (e.keep ? '' : d.unsavedReplayPrefix) + e.name + Replay.extension; }
}
((__export_ReplayStorageFileSystem = d), (d.manifestFileName = '_index.json'), (d.unsavedReplayPrefix = 'Unsaved_'));
export { __export_ReplayStorageFileSystem as ReplayStorageFileSystem };
