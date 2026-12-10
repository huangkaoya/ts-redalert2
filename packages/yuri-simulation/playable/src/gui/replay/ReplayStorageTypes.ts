export type ReplayStorageEntry = {
  id: string;
  name: string;
  keep: boolean;
  timestamp: number;
};

export type ReplayManifest = ReplayStorageEntry[];
export type SerializedReplay = string;
export type ReplayStorageData = Blob | SerializedReplay;

export interface ReplayStorage {
  getManifest(rebuild?: boolean): Promise<ReplayManifest>;
  saveManifest(manifest: ReplayManifest): Promise<void>;
  getReplayData(entry: ReplayStorageEntry): Promise<ReplayStorageData>;
  hasReplayData(entry: ReplayStorageEntry): Promise<boolean>;
  saveReplayData(entry: ReplayStorageEntry, replay: SerializedReplay): Promise<void>;
  deleteReplayData(entry: ReplayStorageEntry): Promise<void>;
}

export type ReplayStorageManifestEntry = ReplayStorageEntry;

export type ReplayStorageFile = VirtualFile;

export interface ReplayStorageDirectory {
  containsEntry(name: string): Promise<boolean>;
  deleteFile(name: string): Promise<void>;
  openFile(name: string): Promise<ReplayStorageFile>;
  writeFile(file: File | ReplayStorageFile): Promise<void>;
  getEntries(): AsyncIterable<string>;
}

export interface ReplayStorageRawFile {
  name: string;
  lastModified: number;
}

export interface ReplayStorageFileSystemDirectory extends ReplayStorageDirectory {
  getRawFile(name: string): Promise<ReplayStorageData>;
  getRawFiles(): AsyncIterable<ReplayStorageRawFile>;
}

export interface ReplayLocalPreferences {
  getItem(key: string): string | undefined;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
  listItems(): Iterable<string>;
}

export interface ReplayStorageMigrationFileSystem {
  getReplayFileName(replay: ReplayStorageManifestEntry): string;
  saveManifest(replays: ReplayStorageManifestEntry[]): Promise<void>;
}

export interface ReplayStorageMigrationSplashScreen {
  setLoadingText(text: string): void;
}

export interface ReplayStorageMigrationStrings {
  get(key: string, progress: number): string;
}
import type { VirtualFile } from '../../data/vfs/VirtualFile';
