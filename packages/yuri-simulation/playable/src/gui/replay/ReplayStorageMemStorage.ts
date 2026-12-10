import type { ReplayManifest, ReplayStorage, ReplayStorageEntry, SerializedReplay } from './ReplayStorageTypes';

let __export_ReplayStorageMemStorage: typeof i;
class i implements ReplayStorage {
  manifest: string | undefined;
  replays: Map<string, SerializedReplay>;

  constructor() {
    this.replays = new Map();
  }
  async getManifest(): Promise<ReplayManifest> {
    return this.manifest ? JSON.parse(this.manifest) : [];
  }
  async saveManifest(manifest: ReplayManifest): Promise<void> {
    this.manifest = JSON.stringify(manifest);
  }
  async getReplayData(entry: ReplayStorageEntry): Promise<SerializedReplay> {
    var t = this.replays.get(entry.id);
    if (!t) throw new Error(`Replay "${entry.id}" not found in memory`);
    return t;
  }
  async hasReplayData(entry: ReplayStorageEntry): Promise<boolean> {
    return this.replays.has(entry.id);
  }
  async saveReplayData(entry: ReplayStorageEntry, replay: SerializedReplay): Promise<void> {
    this.replays.set(entry.id, replay);
  }
  async deleteReplayData(entry: ReplayStorageEntry): Promise<void> {
    this.replays.delete(entry.id);
  }
}
__export_ReplayStorageMemStorage = i;
export { __export_ReplayStorageMemStorage as ReplayStorageMemStorage };
