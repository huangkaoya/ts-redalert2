import type { Archive } from '../data/vfs/Archive';
import type { VirtualFile } from '../data/vfs/VirtualFile';

// Keep the legacy engine boundary here so headless callers consume a checked contract.
import { Engine as legacyEngine } from '../engine/Engine';

export interface EngineFacade {
  vfs?: EngineVirtualFileSystem;
  readonly mixinRulesFileNames: ReadonlyMap<unknown, string>;
  destroy(): void;
  getActiveEngine(): number;
  getAi(): unknown;
  getArt(): unknown;
  getFileNameVariant(fileName: string): string;
  getIni(fileName: string): unknown;
  getMpModes(): EngineGameModes;
  getRules(): unknown;
  getTheaterIni(engineType: number, theaterType: number): unknown;
  getTheaterSettings(engineType: number, theaterType: number): EngineTheaterSettings;
  getTileData(): unknown;
  getVersion(): string;
  initGameResSource(source: unknown): void;
  initRfs(rootHandle: FileSystemDirectoryHandle): Promise<unknown>;
  initVfs(realFileSystem: unknown, logger: unknown): Promise<EngineVirtualFileSystem>;
  loadRules(): void;
  setActiveEngine(engineType: number): void;
}

export interface EngineGameMode {
  id: number;
  rulesOverride: string;
}

export interface EngineGameModes {
  getAll(): EngineGameMode[];
  getById(id: number): EngineGameMode | undefined;
}

export interface EngineTheaterSettings {
  extension: string;
  mixes: string[];
}

export interface EngineVirtualFileSystem {
  getFileBlobWithRfs(name: string): Promise<Blob>;
  allArchives: Map<string, Archive>;
  archivesByPriority: Archive[];
  addArchive(archive: Archive, name: string): void;
  addMixFile(fileName: string): Promise<void>;
  hasArchive(name: string): boolean;
  fileExists(name: string): boolean;
  loadExtraMixFiles(engineType: number): Promise<void>;
  loadImplicitMixFiles(engineType: number): Promise<void>;
  loadStandaloneFiles(options: { exclude: string[] }): Promise<void>;
  openFileWithRfs(fileName: string): Promise<VirtualFile>;
  removeArchive(name: string): void;
}

// Convert the runtime export to unknown at the boundary before the checked
// facade below validates its public shape.
const legacyEngineValue: unknown = legacyEngine;

export const Engine = legacyEngineValue as EngineFacade;
