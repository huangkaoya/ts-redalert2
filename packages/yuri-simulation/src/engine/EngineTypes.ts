import type { HvaFile } from '../data/HvaFile';
import type { IniFile } from '../data/IniFile';
import type { Mp3File } from '../data/Mp3File';
import type { Palette } from '../data/Palette';
import type { ShpFile } from '../data/ShpFile';
import type { TmpFile } from '../data/TmpFile';
import type { VxlFile } from '../data/VxlFile';
import type { WavFile } from '../data/WavFile';
import type { RealFileSystem } from '../data/vfs/RealFileSystem';
import type { VirtualFileSystem } from '../data/vfs/VirtualFileSystem';
import type { VirtualFile } from '../data/vfs/VirtualFile';
import type { LazyAsyncResourceCollection } from './LazyAsyncResourceCollection';
import type { LazyResourceCollection } from './LazyResourceCollection';
import type { LazyAudioResourceCollection } from './LazyAudioResourceCollection';
import type { MapList } from './MapList';
import type { EngineType } from './EngineType';
import type { GameResSource } from './gameRes/GameResSource';
import type { TheaterType } from './TheaterType';

export interface EngineRfsSettings {
  menuVideoFileName: string;
  splashImgFileName: string;
  mapDir: string;
  modDir: string;
  musicDir: string;
  tauntsDir: string;
  cacheDir: string;
  replayDir: string;
}

export interface EngineTheaterSettings {
  type: TheaterType;
  theaterIni: string;
  mixes: string[];
  extension: string;
  newTheaterChar: string;
  isoPaletteName: string;
  unitPaletteName: string;
  overlayPaletteName: string;
  libPaletteName: string;
}

export interface EngineTheater {
  type: TheaterType;
  settings: Pick<
    EngineTheaterSettings,
    'isoPaletteName' | 'overlayPaletteName' | 'unitPaletteName' | 'libPaletteName' | 'extension' | 'newTheaterChar'
  >;
  tileSets: unknown;
}

export interface EngineResourceRegistry {
  images: LazyResourceCollection<ShpFile, VirtualFile>;
  voxels: LazyResourceCollection<VxlFile, VirtualFile>;
  voxelAnims: LazyResourceCollection<HvaFile, VirtualFile>;
  sounds: LazyAudioResourceCollection;
  themes: LazyAsyncResourceCollection<Mp3File, File>;
  taunts: LazyAsyncResourceCollection<WavFile, File>;
  iniFiles: LazyResourceCollection<IniFile, VirtualFile>;
  tileData: LazyResourceCollection<TmpFile, VirtualFile>;
  palettes: LazyResourceCollection<Palette, VirtualFile>;
  theaters: Map<TheaterType, EngineTheater>;
}

export interface EngineRuntimeState {
  activeEngine: EngineType | undefined;
  activeTheater: EngineTheater | undefined;
  activeMod: string | undefined;
  art: IniFile | undefined;
  ai: IniFile | undefined;
  gameResSource: GameResSource | undefined;
  mapList: InstanceType<typeof MapList> | undefined;
  modHash: number | undefined;
  rfs: RealFileSystem | undefined;
  rules: IniFile | undefined;
  vfs: VirtualFileSystem | undefined;
}
