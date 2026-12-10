import { Replay } from '../../network/gamestate/Replay';
import * as ReplayStorageFileSystemModule from './ReplayStorageFileSystem';
import type {
  ReplayLocalPreferences,
  ReplayStorageDirectory,
  ReplayStorageManifestEntry,
  ReplayStorageMigrationFileSystem,
  ReplayStorageMigrationSplashScreen,
  ReplayStorageMigrationStrings,
} from './ReplayStorageTypes';
import { generateReplayUuid } from './ReplayUuid';

type ReplayStorageFileSystemStatic = { manifestFileName: string };

let __export_ReplayStorageMigration: typeof i;
class i {
  static migratedMarker: string;
  splashScreen: ReplayStorageMigrationSplashScreen;
  strings: ReplayStorageMigrationStrings;
  replayDir: ReplayStorageDirectory;
  localPrefs: ReplayLocalPreferences;
  storageFileSystem: ReplayStorageMigrationFileSystem;

  constructor(
    e: ReplayStorageMigrationSplashScreen,
    t: ReplayStorageMigrationStrings,
    i: ReplayStorageDirectory,
    r: ReplayLocalPreferences,
    s: ReplayStorageMigrationFileSystem,
  ) {
    ((this.splashScreen = e),
      (this.strings = t),
      (this.replayDir = i),
      (this.localPrefs = r),
      (this.storageFileSystem = s));
  }
  async migrate(): Promise<void> {
    4 !== Number(this.localPrefs.getItem(i.migratedMarker) || 0) &&
      (console.info('Running replay storage migrations...'),
      await this.runMigrationTo4(),
      this.localPrefs.setItem(i.migratedMarker, '4'),
      console.info('Migrations finished.'));
  }
  async runMigrationTo4(): Promise<void> {
    this.localPrefs.removeItem('_r_replayList');
    for (const e of this.localPrefs.listItems()) e.startsWith('_r_replay_') && this.localPrefs.removeItem(e);
    const i = this.replayDir;
    const n = 'replays.json';
    if (await i.containsEntry(n))
      if (
        await i.containsEntry(
          (ReplayStorageFileSystemModule.ReplayStorageFileSystem as ReplayStorageFileSystemStatic).manifestFileName,
        )
      )
        await i.deleteFile(n);
      else {
        const r = (await i.openFile(n)).readAsString('utf-8');
        let t: ReplayStorageManifestEntry[] = [];
        try {
          t = JSON.parse(r) as ReplayStorageManifestEntry[];
        } catch (_e) {}
        if (t.length) {
          this.splashScreen.setLoadingText(this.strings.get('ts:replay_storage_migrating', 0));
          const r: ReplayStorageManifestEntry[] = [];
          const e = new Set<string>();
          for await (const o of i.getEntries()) o.endsWith(Replay.extension) && e.add(o);
          const s = new Map<string, string>();
          const a = new Set<string>();
          for (const l of t) {
            const c = 'replay_' + l.id + Replay.extension;
            if (e.has(c)) {
              const e: ReplayStorageManifestEntry = {
                id: generateReplayUuid(),
                name: Replay.sanitizeFileName(l.name),
                keep: l.keep,
                timestamp: l.timestamp,
              };
              r.push(e);
              let t = this.storageFileSystem.getReplayFileName(e);
              let i = 1;
              for (; a.has(t.toLowerCase()); )
                ((t = t.replace(Replay.extension, '')),
                  1 < i && (t = t.replace(/ \(\d+\)$/, '')),
                  (t += ` (${++i})` + Replay.extension));
              (1 < i && (e.name += ` (${i})`), s.set(c, t), a.add(t.toLowerCase()));
            }
          }
          await i.deleteFile(n);
          try {
            let t = 0;
            const d = s.size;
            for (const [h, u] of s) {
              const e = await i.openFile(h);
              ((e.filename = u),
                await i.writeFile(e),
                await i.deleteFile(h),
                this.splashScreen.setLoadingText(
                  this.strings.get('ts:replay_storage_migrating', Math.floor((++t / d) * 100)),
                ));
            }
            await this.storageFileSystem.saveManifest(r);
          } catch (e) {
            console.error(e);
          }
        } else await i.deleteFile(n);
      }
  }
}
((__export_ReplayStorageMigration = i), (i.migratedMarker = '_r_replays_migrated'));
export { __export_ReplayStorageMigration as ReplayStorageMigration };
