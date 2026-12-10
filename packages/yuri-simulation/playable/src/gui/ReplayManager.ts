import { Replay } from '../network/gamestate/Replay';
import { ReplayExistsError } from './replay/ReplayExistsError';
import { generateReplayUuid } from './replay/ReplayUuid';
import type { ReplayManifest, ReplayStorage, ReplayStorageData, ReplayStorageEntry, SerializedReplay } from './replay/ReplayStorageTypes';

export class ReplayManager {
  private storage: ReplayStorage;

  constructor(storage: ReplayStorage) {
    this.storage = storage;
  }

  async loadList(rebuild = false): Promise<ReplayManifest> {
    return await this.storage.getManifest(rebuild);
  }

  async loadSerializedReplay(entry: ReplayStorageEntry): Promise<ReplayStorageData> {
    return await this.storage.getReplayData(entry);
  }

  async loadReplay(entry: ReplayStorageEntry): Promise<Replay> {
    const serialized = await this.loadSerializedReplay(entry);
    const replay = new Replay();
    replay.unserialize(await this.readReplayData(serialized), entry);
    return replay;
  }

  async saveReplay(replay: Replay, keep = false): Promise<string> {
    const name = replay.name;
    if (!name) throw new Error('Replay is not initialized');
    const entry: ReplayStorageEntry = {
      id: generateReplayUuid(),
      name,
      keep,
      timestamp: replay.timestamp as number,
    };
    let duplicateCount = 1;
    while (await this.storage.hasReplayData(entry)) {
      if (1 < duplicateCount) entry.name = entry.name.replace(/ \(\d+\)$/, '');
      entry.name += ` (${++duplicateCount})`;
    }
    const manifest = await this.loadList();
    const unsavedReplays = manifest.filter((candidate) => !candidate.keep);
    if (50 < unsavedReplays.length) {
      for (const candidate of unsavedReplays.slice(50)) {
        await this.storage.deleteReplayData(candidate);
        manifest.splice(manifest.indexOf(candidate), 1);
      }
    }
    manifest.unshift(entry);
    await this.storage.saveReplayData(entry, replay.serialize());
    await this.storage.saveManifest(manifest);
    return entry.id;
  }

  async keepReplay(id: string, name: string): Promise<void> {
    const manifest = await this.loadList();
    const existing = manifest.find((candidate) => candidate.id === id);
    if (!existing) return;
    const keptReplay: ReplayStorageEntry = {
      ...existing,
      name: Replay.sanitizeFileName(name),
      keep: true,
    };
    if (await this.storage.hasReplayData(keptReplay)) {
      throw new ReplayExistsError(`A replay with name "${keptReplay.name}" already exists`);
    }
    const serialized = await this.readReplayData(await this.storage.getReplayData(existing));
    await this.storage.deleteReplayData(existing);
    await this.storage.saveReplayData(keptReplay, serialized);
    Object.assign(existing, keptReplay);
    await this.storage.saveManifest(manifest);
  }

  async deleteReplay(entry: ReplayStorageEntry): Promise<void> {
    await this.storage.deleteReplayData(entry);
    const manifest = await this.loadList();
    const index = manifest.findIndex((candidate) => candidate.id === entry.id);
    if (-1 !== index) {
      manifest.splice(index, 1);
      await this.storage.saveManifest(manifest);
    }
  }

  async importReplay(file: File): Promise<Replay> {
    return await new Promise<Replay>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = async (event) => {
        try {
          const name = file.name.replace(Replay.extension, '');
          const replay = new Replay();
          replay.unserialize((event.target as FileReader).result as string, {
            name,
            timestamp: file.lastModified,
          });
          await this.saveReplay(replay, true);
          resolve(replay);
        } catch (error) {
          reject(error);
        }
      };
      reader.onerror = () => {
        reject(reader.error);
      };
      reader.readAsText(file, 'utf-8');
    });
  }

  private async readReplayData(data: ReplayStorageData): Promise<SerializedReplay> {
    return typeof data === 'string' ? data : await data.text();
  }
}
