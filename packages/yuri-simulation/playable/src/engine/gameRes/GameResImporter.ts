import * as __dep0 from '../../data/MixFile';
import * as __dep1 from '../Engine';
import * as __dep2 from '../EngineType';
import * as __dep3 from '../../util/time';
import * as __dep4 from './importError/ChecksumError';
import * as __dep5 from './importError/FileNotFoundError';
import * as __dep6 from './importError/ArchiveExtractionError';
import * as __dep7 from '../../data/vfs/VirtualFile';
import * as __dep8 from '../mixDatabase';
import * as __dep9 from '../../data/Palette';
import * as __dep10 from '../../data/ShpFile';
import * as __dep11 from '../gfx/ImageUtils';
import * as __dep12 from '../../util/string';
import { VideoConverter } from './VideoConverter';
import * as __dep14 from './importError/InvalidArchiveError';
import * as __dep15 from '../../data/vfs/FileNotFoundError';
import * as __dep16 from '../../data/vfs/IOError';
import * as __dep17 from '../../data/vfs/RealFileSystemDir';
import * as __dep18 from './importError/NoWebAssemblyError';
import * as __dep19 from '../../network/HttpRequest';
import * as __dep20 from './importError/ArchiveDownloadError';
import type { Config } from '../../Config';
import type { Strings } from '../../data/Strings';
import type { RealFileSystemDir } from '../../data/vfs/RealFileSystemDir';
import type { VirtualFile } from '../../data/vfs/VirtualFile';
import type { SevenZipModule } from '7z-wasm';
import { readSevenZipExtractedBytes } from '../../runtime/readSevenZipFile';
import type { SevenZipFsDirectoryNode } from '../../runtime/SevenZipTypes';
import type { Sentry } from '../../util/Sentry';
import type { EngineType } from '../EngineType';
import type { GameResProgressHandler } from './GameResContracts';
import type { FFmpeg } from '@ffmpeg/ffmpeg';
import { createLocalFfmpeg, transcodeMedia } from '../../runtime/ffmpeg';

type GameResImportSource = URL | FileSystemFileHandle | FileSystemDirectoryHandle;
type GameResAppConfig = Pick<Config, 'getCorsProxy'>;
type GameResStrings = Pick<Strings, 'get'>;
type GameResSentry = Pick<Sentry, 'captureException'>;
type GameResArchive = InstanceType<typeof __dep0.MixFile>;
type SevenZipRuntimeFs = SevenZipModule['FS'];
type SevenZipRuntimeStream = ReturnType<SevenZipRuntimeFs['open']> & {
  node: {
    name: string;
    contents: Uint8Array;
    usedBytes: number;
  };
  stream_ops: {
    write(
      stream: SevenZipRuntimeStream,
      data: Uint8Array,
      offset: number,
      length: number,
      position: number,
      canOwn?: boolean,
    ): number;
  };
};
type ErrorDetails = { errno?: number; message?: string; name?: string };

let __export_GameResImporter: typeof i;
let c: typeof __dep0;
let v: typeof __dep1;
let b: typeof __dep2;
let S: typeof __dep3;
let l: typeof __dep4;
let w: typeof __dep5;
let E: typeof __dep6;
let s: typeof __dep7;
let h: typeof __dep8;
let a: typeof __dep9;
let n: typeof __dep10;
let o: typeof __dep11;
let C: typeof __dep12;
let x: typeof __dep14;
let O: typeof __dep15;
let A: typeof __dep16;
let M: typeof __dep17;
let R: typeof __dep18;
let P: typeof __dep19;
let I: typeof __dep20;
let d: Map<string, number>;
function k(e: number): number {
  return e / 1024 / 1024;
}
function isRuntimeOpenStream(stream: ReturnType<SevenZipRuntimeFs['open']>): stream is SevenZipRuntimeStream {
  if (typeof stream !== 'object' || stream === null) return false;
  if (!('node' in stream) || !('stream_ops' in stream)) return false;
  const node = stream.node;
  const streamOps = stream.stream_ops;
  if (typeof node !== 'object' || node === null || typeof streamOps !== 'object' || streamOps === null) return false;
  return 'name' in node && typeof node.name === 'string' && 'write' in streamOps && typeof streamOps.write === 'function';
}

function B(open: SevenZipRuntimeFs['open']): SevenZipRuntimeFs['open'] {
  return function (path, flags, mode, fdStart, fdEnd) {
    const stream = open(path, flags, mode, fdStart, fdEnd);
    if (!isRuntimeOpenStream(stream)) {
      return stream;
    }
    const size = d.get(stream.node.name);
    if (size) {
      stream.node.contents = new Uint8Array(size);
      const write = stream.stream_ops.write;
      stream.stream_ops = {
        ...stream.stream_ops,
      };
      stream.stream_ops.write = function (target, data, offset, length, position, canOwn) {
        position || (target.node.usedBytes = target.node.contents.byteLength);
        const bytesWritten = write(target, data, offset, length, position, canOwn);
        return (position || (target.node.usedBytes = bytesWritten), bytesWritten);
      };
    }
    return stream;
  };
}
(function (e) {
  c = e;
})(__dep0);
(function (e) {
  v = e;
})(__dep1);
(function (e) {
  b = e;
})(__dep2);
(function (e) {
  S = e;
})(__dep3);
(function (e) {
  l = e;
})(__dep4);
(function (e) {
  w = e;
})(__dep5);
(function (e) {
  E = e;
})(__dep6);
(function (e) {
  s = e;
})(__dep7);
(function (e) {
  h = e;
})(__dep8);
(function (e) {
  a = e;
})(__dep9);
(function (e) {
  n = e;
})(__dep10);
(function (e) {
  o = e;
})(__dep11);
(function (e) {
  C = e;
})(__dep12);
(function (e) {
  x = e;
})(__dep14);
(function (e) {
  O = e;
})(__dep15);
(function (e) {
  A = e;
})(__dep16);
(function (e) {
  M = e;
})(__dep17);
(function (e) {
  R = e;
})(__dep18);
(function (e) {
  P = e;
})(__dep19);
(function (e) {
  I = e;
})(__dep20);
 d = new Map()
  .set('ra2.mix', 281895456)
  .set('ra2md.mix', 204527696)
  .set('language.mix', 53116040)
  .set('langmd.mix', 84883510)
  .set('multi.mix', 25856283)
  .set('multimd.mix', 31264268)
  .set('theme.mix', 76862662)
  .set('thememd.mix', 46859102)
  .set('expandmd01.mix', 4813968);
class i {
      declare appConfig: GameResAppConfig;
      declare strings: GameResStrings;
      declare sentry: GameResSentry | undefined;

      constructor(e: GameResAppConfig, t: GameResStrings, i?: GameResSentry) {
        ((this.appConfig = e), (this.strings = t), (this.sentry = i));
      }
      async import(source: GameResImportSource, destination: RealFileSystemDir, engineType: EngineType, progress: GameResProgressHandler): Promise<void> {
        const mixFiles = ['ra2.mix', 'language.mix', 'multi.mix'];
        engineType === b.EngineType.YurisRevenge && mixFiles.push('ra2md.mix', 'langmd.mix', 'expandmd01.mix', 'multimd.mix');
        const themeMix = v.Engine.getFileNameVariant('theme.mix');
        mixFiles.push(themeMix);
        const optionalMixFiles = new Set([themeMix]);
        const tauntsDir: string = v.Engine.rfsSettings.tauntsDir;
        const strings = this.strings;
        progress(strings.get('ts:import_preparing_for_import'));
        if (source instanceof URL || source.kind === 'file') {
          if (!window.WebAssembly) throw new R.NoWebAssemblyError('WebAssembly is not available');
          let exitCode: number | undefined;
          let exitDetails: ErrorDetails | undefined;
          let sevenZip: SevenZipModule;
          try {
            const { default: createSevenZip } = await import('../../runtime/7z-wasm');
            sevenZip = await createSevenZip({
              quit: (code, exitStatus) => {
                exitCode = code;
                exitDetails = { message: exitStatus.message };
              },
            });
          } catch (error) {
            const details = error as ErrorDetails;
            if (details.message?.match(/Load failed|Failed to fetch/))
              throw new P.DownloadError('Failed to load 7z-wasm', { cause: error });
            if (error instanceof WebAssembly.RuntimeError)
              throw new A.IOError("Couldn't load 7z-wasm", { cause: error });
            throw error;
          }
          let archiveName: string;
          {
            let archiveBytes: Uint8Array;
            if (source instanceof URL) {
              let downloadedBytes = 0;
              const archiveUrl = source.toString();
              const corsProxy = this.appConfig.getCorsProxy(source.hostname);
              let requestUrl = archiveUrl;
              corsProxy && (requestUrl = '' + corsProxy + encodeURIComponent(archiveUrl));
              try {
                ((archiveBytes = await new P.HttpRequest().fetchBinary(requestUrl, void 0, {
                  onDownloadStateChange: downloading => progress(undefined, undefined, downloading),
                  onProgress: (bytes, totalBytes) => {
                    ((downloadedBytes += bytes),
                      progress(
                        totalBytes
                          ? strings.get('ts:downloadingpgsize', k(downloadedBytes), k(totalBytes), (downloadedBytes / totalBytes) * 100)
                          : strings.get('ts:downloadingpgunkn', k(downloadedBytes)),
                      ));
                  },
                })),
                  (archiveName = 'archive'));
              } catch (error) {
                if (error instanceof P.DownloadError)
                  throw new I.ArchiveDownloadError(archiveUrl, 'Archive download failed', { cause: error });
                throw error;
              }
            } else {
              const file = await (source as FileSystemFileHandle).getFile();
              ((archiveBytes = new Uint8Array(await file.arrayBuffer())), (archiveName = file.name));
            }
            (progress(strings.get('ts:import_loading_archive')), sevenZip.FS.chdir('/tmp'));
            try {
              const archive = sevenZip.FS.open(archiveName, 'w+');
              (sevenZip.FS.write(archive, archiveBytes, 0, archiveBytes.byteLength, 0, !0), sevenZip.FS.close(archive));
            } catch (error) {
              if (error instanceof DOMException)
                throw new A.IOError(`File "${archiveName}" could not be read (${error.name})`, { cause: error });
              throw error;
            }
          }
          sevenZip.FS.open = B(sevenZip.FS.open);
          for (const requestedFile of [...mixFiles, tauntsDir]) {
            if ((progress(strings.get('ts:import_extracting', requestedFile)), await S.sleep(100), sevenZip.callMain(['x', '-ssc-', '-r', archiveName, requestedFile]), exitCode)) {
              if (1 !== exitCode) throw new x.InvalidArchiveError('7-Zip exited with code ' + exitCode, { cause: exitDetails });
              if (exitDetails?.message?.match(/out of memory|allocation/i)) throw new RangeError('Out of memory', { cause: exitDetails });
              throw new E.ArchiveExtractionError('Archive extraction failed with code ' + exitCode, { cause: exitDetails });
            }
            let extractedEntries: string[];
            for (;;) {
              const extractedDirectory = sevenZip.FS.lookupPath(sevenZip.FS.cwd()).node as SevenZipFsDirectoryNode;
              extractedEntries = Object.keys(extractedDirectory.contents);
              const nestedEntries = extractedEntries.filter((entry) => !C.equalsIgnoreCase(entry, requestedFile) && entry !== archiveName);
              if (1 !== nestedEntries.length || !sevenZip.FS.lookupPath(nestedEntries[0]).node.isFolder) break;
              sevenZip.FS.chdir(nestedEntries[0]);
            }
            if (requestedFile !== tauntsDir) {
              const extractedFileName = extractedEntries.find((entry) => C.equalsIgnoreCase(entry, requestedFile)) ?? requestedFile;
              progress(strings.get('ts:import_importing', requestedFile));
              let file: VirtualFile;
              try {
                ((file = this.readFileFromEmFs(sevenZip.FS, extractedFileName)), sevenZip.FS.unlink(extractedFileName));
              } catch (error) {
                if ((error as ErrorDetails).errno !== 44) throw error;
                if (optionalMixFiles.has(requestedFile)) {
                  console.warn(`Mix file "${requestedFile}" not found. Skipping.`);
                  continue;
                }
                throw new w.FileNotFoundError(requestedFile);
              }
              await this.importMixArchive(file, destination, progress, strings);
            } else {
              const tauntsSourceDir = extractedEntries.find((entry) => C.equalsIgnoreCase(entry, tauntsDir));
              if (tauntsSourceDir) {
                const tauntDirectory = sevenZip.FS.lookupPath(tauntsSourceDir).node as SevenZipFsDirectoryNode;
                const tauntFiles = Object.keys(tauntDirectory.contents).map((entry) => tauntsSourceDir + '/' + entry);
                try {
                  const tauntsDestination = await destination.getOrCreateDirectory(tauntsDir);
                  for (const tauntFile of tauntFiles) {
                    progress(strings.get('ts:import_importing', tauntFile));
                    const file = this.readFileFromEmFs(sevenZip.FS, tauntFile);
                    (sevenZip.FS.unlink(tauntFile), await tauntsDestination.writeFile(file, file.filename.toLowerCase()));
                  }
                  sevenZip.FS.rmdir(tauntsSourceDir);
                } catch (error) {
                  if (!(error instanceof DOMException || error instanceof A.IOError || (error as ErrorDetails).errno === 44)) throw error;
                  console.warn('Failed to copy taunts folder. Skipping.', [error]);
                }
              } else console.warn('Taunts folder not found in archive. Skipping.');
            }
            sevenZip.FS.chdir('/tmp');
          }
          sevenZip.FS.unlink(archiveName);
          try {
            await destination.openFile('ra2.mix');
          } catch (error) {
            error instanceof A.IOError && (progress(this.strings.get('GUI:LoadingEx')), location.reload(), await new Promise<void>(() => {}));
          }
        } else {
          const sourceDir = new M.RealFileSystemDir(source as FileSystemDirectoryHandle, !0);
          const sourceEntries = await sourceDir.listEntries();
          for (const requestedFile of mixFiles) {
            progress(strings.get('ts:import_importing', requestedFile));
            const sourceFileName = sourceEntries.find((entry) => C.equalsIgnoreCase(entry, requestedFile)) ?? requestedFile;
            let file: VirtualFile;
            try {
              file = await sourceDir.openFile(sourceFileName);
            } catch (error) {
              if (error instanceof O.FileNotFoundError) {
                if (optionalMixFiles.has(requestedFile)) {
                  console.warn(`Mix file "${requestedFile}" not found. Skipping.`);
                  continue;
                }
                throw new w.FileNotFoundError(requestedFile);
              }
              throw error;
            }
            await this.importMixArchive(file, destination, progress, strings);
          }
          const tauntsSourceName = sourceEntries.find((entry) => C.equalsIgnoreCase(entry, tauntsDir)) ?? tauntsDir;
          let tauntsSource: RealFileSystemDir | undefined;
          try {
            tauntsSource = await sourceDir.getDirectory(tauntsSourceName);
          } catch (error) {
            if (!(error instanceof O.FileNotFoundError || error instanceof A.IOError)) throw error;
            console.warn(`Directory "${tauntsSourceName}" not found (${(error as ErrorDetails).name}). Skipping.`, error);
          }
          if (tauntsSource)
            try {
              const tauntsDestination = await destination.getOrCreateDirectory(tauntsDir, !0);
              for await (const file of tauntsSource.getRawFiles()) {
                progress(strings.get('ts:import_importing', tauntsDestination.name + '/' + file.name));
                await tauntsDestination.writeFile(file, file.name.toLowerCase());
              }
            } catch (error) {
              if (!(error instanceof A.IOError)) throw error;
              console.warn('Failed to copy taunts folder. Skipping.', [error]);
            }
        }
      }
      readFileFromEmFs(e: SevenZipRuntimeFs, t: string): VirtualFile {
        return s.VirtualFile.fromBytes(readSevenZipExtractedBytes(e, t), t.slice(t.lastIndexOf('/') + 1));
      }
      async importMixArchive(t: VirtualFile, i: RealFileSystemDir, r: GameResProgressHandler, s: GameResStrings): Promise<void> {
        const fileName = t.filename.toLowerCase();
        const isThemeMix = fileName.match(/^theme[^.]*\.mix$/);
        if (!t.getSize()) {
          if (isThemeMix) return void console.warn(`Mix file ${t.filename} is empty. Skipping.`);
          throw new l.ChecksumError(`Mix file "${fileName}" is empty`, fileName);
        }
        if (isThemeMix || (await i.writeFile(t, fileName)), isThemeMix) {
          const musicDirName: string = v.Engine.rfsSettings.musicDir;
          const musicDir = await i.getOrCreateDirectory(musicDirName, !0);
          await this.importMusic(t, musicDir, (progress) => r(s.get('ts:import_importing_pg', fileName, progress)));
        } else if (fileName === (v.Engine.getActiveEngine() === b.EngineType.YurisRevenge ? 'langmd.mix' : 'language.mix')) {
          r(s.get('ts:import_importing_long', fileName));
          const archive = new c.MixFile(t.stream, fileName) as GameResArchive;
          if (v.Engine.getActiveEngine() === b.EngineType.YurisRevenge) {
            const splash = await this.importSplashImage(archive, i);
            r(void 0, splash);
          }
          // Convert menu BIK whenever the pack contains it — not only when a MOD is already active.
          // Importing the full pack without a MOD used to skip this, so later MOD sessions had no ra2ts_l.webm.
          if (archive.containsFile('ra2ts_l.bik')) {
            try {
              await this.importVideo(archive, i);
            } catch (error) {
              console.warn('Failed to convert menu video from language.mix; continuing without local webm.', error);
            }
          }
        } else if (v.Engine.getActiveEngine() === b.EngineType.RedAlert2 && fileName.match(/ra2\.mix/)) {
          const ra2Archive = new c.MixFile(t.stream, fileName) as GameResArchive;
          if (!ra2Archive.containsFile('local.mix')) throw new w.FileNotFoundError('local.mix');
          const localArchive = new c.MixFile(ra2Archive.openFile('local.mix').stream, 'local.mix') as GameResArchive;
          const splash = await this.importSplashImage(localArchive, i);
          r(void 0, splash);
        }
      }
      async importMusic(e: VirtualFile, i: RealFileSystemDir, t: (progress: number) => void): Promise<void> {
        let archive: GameResArchive;
        try {
          archive = new c.MixFile(e.stream, e.filename) as GameResArchive;
        } catch (error) {
          return (console.warn('Failed to read music mix archive. Skipping.'), void console.error(error));
        }
        const tracks = h.mixDatabase.get(e.filename.toLowerCase());
        if (!tracks) {
          console.warn(`File "${e.filename}" not found in mix database. Skipping music import.`);
          return;
        }
        let ffmpeg: FFmpeg | undefined;
        try {
          for (const [index, wavName] of tracks.entries()) {
            t(Math.floor(index * 100 / tracks.length));
            if (!wavName.endsWith('.wav')) throw new Error(`Music file "${wavName}" is not a WAV file`);
            if (!archive.containsFile(wavName)) {
              console.warn(`Music file "${wavName}" was not found in mix archive. Skipping.`);
              continue;
            }
            const wavFile = archive.openFile(wavName);
            if (!wavFile.stream.byteLength) {
              console.warn(`Music file "${wavName}" is empty in the mix archive. Skipping.`);
              continue;
            }
            const mp3Name = wavName.replace(/\.wav$/, '.mp3');
            let bytes: Uint8Array;
            try {
              ffmpeg ??= await createLocalFfmpeg();
              bytes = await transcodeMedia(ffmpeg, wavFile, mp3Name, ['-vn', '-ar', '22050', '-b:a', '96k']);
            } catch (error) {
              console.warn(`Failed to convert music file "${wavName}". Skipping.`, error);
              continue;
            }
            try {
              await i.writeFile(new File([bytes as BlobPart], mp3Name, { type: 'application/octet-stream' }));
            } catch (error) {
              console.warn(`Failed to write music file "${mp3Name}". Skipping.`, error);
            }
          }
        } finally {
          ffmpeg?.terminate();
        }
      }
      async importVideo(e: GameResArchive, t: RealFileSystemDir): Promise<void> {
        const binkFileName = 'ra2ts_l.bik';
        if (!e.containsFile(binkFileName)) throw new w.FileNotFoundError(binkFileName);
        const binkFile = e.openFile(binkFileName);
        const ffmpeg = await createLocalFfmpeg().catch((error) => {
          if (String(error).match(/Load failed|Failed to fetch/)) {
            throw new P.DownloadError('Failed to load FFmpeg', { cause: error });
          }
          throw error;
        });
        try {
          const bytes = await new VideoConverter().convertBinkVideo(ffmpeg, binkFile);
          const menuVideoFileName: string = v.Engine.rfsSettings.menuVideoFileName;
          await t.writeFile(new File([bytes as BlobPart], menuVideoFileName, { type: 'video/webm' }));
        } finally {
          ffmpeg.terminate();
        }
      }
      async importSplashImage(e: GameResArchive, t: RealFileSystemDir): Promise<Blob> {
        const shpFileName = v.Engine.getFileNameVariant('glsl.shp');
        const paletteFileName = v.Engine.getFileNameVariant('gls.pal');
        if (!e.containsFile(shpFileName)) throw new w.FileNotFoundError(shpFileName);
        const shp = new n.ShpFile(e.openFile(shpFileName));
        if (!e.containsFile(paletteFileName)) throw new w.FileNotFoundError(paletteFileName);
        const palette = new a.Palette(e.openFile(paletteFileName));
        const image = await o.ImageUtils.convertShpToPng(shp, palette);
        const splashImageFileName: string = v.Engine.rfsSettings.splashImgFileName;
        let file: File | undefined;
        try {
          file = new File([image], splashImageFileName, {
            type: image.type,
          });
        } catch (error) {
          (console.error('Failed to convert splash image. Skipping.', error),
            this.sentry?.captureException(
              new Error(`Failed to convert splash image (type=${image.type})`, {
                cause: error,
              }),
            ));
        }
        return (file && (await t.writeFile(file)), image);
      }
    }
__export_GameResImporter = i;
export { __export_GameResImporter as GameResImporter };
