import * as RegexpModule from '@puzzl/core/lib/regexp';
import * as FileSystemAccess from 'file-system-access';
import { RealFileSystemDir } from '../../../../data/vfs/RealFileSystemDir';
import { Zip } from '../../../../data/zip/Zip';
import { Engine } from '../../../../engine/Engine';
import { ReplayStorageFileSystem } from '../../../replay/ReplayStorageFileSystem';
import { ModManager } from '../../mainMenu/modSel/ModManager';
import { Replay } from '../../../../network/gamestate/Replay';
import * as ReactModule from 'react';
import { CssLoader } from '../../../../util/CssLoader';
import { jsAssetUrl } from '../../../../runtime/assetUrl';
import { sleep } from '../../../../util/time';
import type { MessageBoxApi } from '../../../component/MessageBoxApi';

const React = ReactModule as typeof ReactModule & { default: typeof ReactModule };

type StorageMessageBoxApi = InstanceType<typeof MessageBoxApi>;
type StoragePathPattern = string | RegExp;
type StorageDirectoryHandle = FileSystemDirectoryHandle & {
  entries(): AsyncIterableIterator<[string, FileSystemDirectoryHandle | FileSystemFileHandle]>;
  keys(): AsyncIterableIterator<string>;
  values(): AsyncIterableIterator<FileSystemDirectoryHandle | FileSystemFileHandle>;
};
type StorageExplorerProps = {
  messageBoxApi: StorageMessageBoxApi;
  onFileSystemChange(): void;
  startIn?: string;
  storageDirHandle: FileSystemDirectoryHandle;
  strings: StringLookup;
};

function getStorageErrorName(error: unknown): string | undefined {
  return typeof error === 'object' && error !== null && typeof (error as { name?: unknown }).name === 'string'
    ? (error as { name: string }).name
    : undefined;
}

function getStorageErrorMessage(error: unknown): string | undefined {
  return typeof error === 'object' && error !== null && typeof (error as { message?: unknown }).message === 'string'
    ? (error as { message: string }).message
    : undefined;
}

function matchesStoragePath(patterns: StoragePathPattern[], path: string): boolean {
  return patterns.some((pattern) => ('string' === typeof pattern ? path.toLowerCase() === pattern.toLowerCase() : pattern.test(path)));
}

async function listStorageEntries(directory: StorageDirectoryHandle, path: string): Promise<FileExplorerEntry[]> {
  const entries: FileExplorerEntry[] = [];
  for await (const [name, handle] of directory.entries()) {
    entries.push({
      id: name,
      name,
      type: 'directory' === handle.kind ? 'folder' : 'file',
      hash: name,
      attrs:
        'directory' !== handle.kind || matchesStoragePath(modifiablePaths, ('/' !== path ? path : '') + '/' + name)
          ? undefined
          : { canmodify: false },
      ...('file' === handle.kind ? { size: (await handle.getFile()).size } : {}),
    });
  }
  return entries;
}

async function getStorageDirectory(path: string[], directory: FileSystemDirectoryHandle, create = false): Promise<StorageDirectoryHandle> {
  let currentDirectory = directory;
  for (const segment of path.slice(1)) {
    currentDirectory = await currentDirectory.getDirectoryHandle(segment, { create });
  }
  return currentDirectory as StorageDirectoryHandle;
}

const importablePaths: StoragePathPattern[] = [
  '/keyboard.ini',
  /^\/(language|multi|ra2)\.mix$/i,
  '/' + Engine.rfsSettings.menuVideoFileName,
  '/' + Engine.rfsSettings.splashImgFileName,
  new RegExp(`^/${Engine.rfsSettings.musicDir}/([^/]+)\\.mp3$`, 'i'),
  new RegExp(
    `^/${Engine.rfsSettings.replayDir}/` +
      `(([^/]+)${RegexpModule.escape(Replay.extension)})|(${RegexpModule.escape(ReplayStorageFileSystem.manifestFileName)})$`,
    'i',
  ),
  new RegExp(`^/${Engine.rfsSettings.tauntsDir}/tau([^/]+)\\.wav$`, 'i'),
  new RegExp(`^/${Engine.rfsSettings.modDir}/[^/]+/`, 'i'),
  new RegExp(
    `^/${Engine.rfsSettings.mapDir}/` +
      `[^/]+\\.(${[...new Set([...Engine.supportedMapTypes.values()].flat())].join('|')})$`,
    'i',
  ),
];

const lowercasePaths: StoragePathPattern[] = [
  '/keyboard.ini',
  /^\/[^/]+\.mix$/i,
  new RegExp(`^/${Engine.rfsSettings.musicDir}/`, 'i'),
  new RegExp(`^/${Engine.rfsSettings.tauntsDir}/`, 'i'),
];

const protectedDeletePaths: StoragePathPattern[] = [
  /^\/([^/]+)\.mix$/i,
  '/' + Engine.rfsSettings.menuVideoFileName,
  '/' + Engine.rfsSettings.splashImgFileName,
  '/' + Engine.rfsSettings.musicDir,
  '/' + Engine.rfsSettings.tauntsDir,
  '/' + Engine.rfsSettings.replayDir + '/' + ReplayStorageFileSystem.manifestFileName,
];

const modifiablePaths: StoragePathPattern[] = [
  '/',
  '/' + Engine.rfsSettings.replayDir,
  new RegExp(`^/${Engine.rfsSettings.modDir}(/.*)?`),
  new RegExp(`^/${Engine.rfsSettings.mapDir}(/.*)?`),
];

const newFolderDirectories = [Engine.rfsSettings.modDir];

enum OverwriteMode {
  None,
  OverwriteAll,
  SkipAll,
}

export const StorageExplorer = ({
  messageBoxApi,
  storageDirHandle,
  startIn,
  strings,
  onFileSystemChange,
}: StorageExplorerProps): ReturnType<typeof React.default.createElement> => {
  const rootRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    let fileExplorer: FileExplorerInstance | undefined;
    let destroyed = false;
    let resetUploadTimeout: ReturnType<typeof setTimeout> | undefined;
    let overwriteMode = OverwriteMode.None;
    let activeUploadCount = 0;
    let hasNotifiedFileSystemChange = false;

    const updateStorageQuota = async (): Promise<void> => {
      if (!fileExplorer || !navigator.storage?.estimate) return;
      const { usage, quota } = await navigator.storage.estimate();
      if (usage && quota) {
        const status = strings.get('GUI:StorageUsed', fileExplorer.GetDisplayFilesize(usage), fileExplorer.GetDisplayFilesize(quota));
        fileExplorer.SetNamedStatusBarText('quota', quota <= usage ? "<font color='red'>" + status + '</font>' : status);
      }
    };

    const onNewFolder: NonNullable<FileExplorerOptions['onnewfolder']> = async (callback, folder) => {
      if (newFolderDirectories.includes(folder.GetPathIDs().at(-1) ?? '')) {
        const name = await messageBoxApi.prompt(strings.get('GUI:NewFolderPrompt'), strings.get('GUI:Ok'), strings.get('GUI:Cancel'));
        if (name?.match(ModManager.modIdRegex)) {
          try {
            const directory = await getStorageDirectory(folder.GetPathIDs(), storageDirHandle);
            if (await new RealFileSystemDir(directory).containsEntry(name)) {
              callback(strings.get('GUI:NewFolderExists'));
              return;
            }
            const createdDirectory = await directory.getDirectoryHandle(name, { create: true });
            callback({ type: 'folder', name: createdDirectory.name, id: createdDirectory.name, hash: createdDirectory.name });
          } catch (error) {
            console.error(error);
            callback(false);
          }
        } else {
          callback(strings.get('GUI:NewFolderInvalidName'));
        }
      } else {
        callback(strings.get('GUI:NewFolderNotAllowed'));
      }
    };

    const onDelete: NonNullable<FileExplorerOptions['ondelete']> = async (callback, folder, ids) => {
      const protectedPaths: string[] = [];
      const deletablePaths: string[] = [];
      for (const id of ids) {
        const path = [...folder.GetPathIDs(), id].join('/');
        (matchesStoragePath(protectedDeletePaths, path) ? protectedPaths : deletablePaths).push(path);
      }

      if (
        !deletablePaths.length ||
        (await messageBoxApi.confirm(
          1 === ids.length ? strings.get('GUI:ConfirmDeleteFile') : strings.get('GUI:ConfirmDeleteFiles', ids.length),
          strings.get('GUI:Yes'),
          strings.get('GUI:No'),
        ))
      ) {
        for (const path of protectedPaths) {
          if (await messageBoxApi.confirm(strings.get('GUI:ConfirmDeleteSystemFile', path), strings.get('GUI:Yes'), strings.get('GUI:No'))) {
            deletablePaths.push(path);
          }
        }

        if (deletablePaths.length) {
          let deleteError: unknown;
          try {
            for (const path of deletablePaths) {
              console.log(`Deleting "${path}"...`);
              const directory = await getStorageDirectory(path.substring(0, path.lastIndexOf('/')).split('/'), storageDirHandle);
              await directory.removeEntry(path.split('/').pop()!, { recursive: true });
              console.log(`Deleted "${path}".`);
            }
          } catch (error) {
            console.error(error);
            deleteError = error;
          }
          callback(deleteError ? getStorageErrorMessage(deleteError) : false);
          fileExplorer?.RefreshFolders(true);
          if (!hasNotifiedFileSystemChange) {
            hasNotifiedFileSystemChange = true;
            onFileSystemChange();
          }
        } else {
          callback(false);
        }
      } else {
        callback(false);
      }
    };

    const onInitUpload: NonNullable<FileExplorerOptions['oninitupload']> = async (callback, fileInfo) => {
      const path = fileInfo.folder.GetPathIDs().join('/') + fileInfo.fullPath;
      const parentPath = path.substring(0, path.lastIndexOf('/')).split('/');
      let skipFile = false;
      let uploadedFile = false;
      let targetDirectory: StorageDirectoryHandle | undefined;

      if (resetUploadTimeout) {
        clearTimeout(resetUploadTimeout);
        resetUploadTimeout = undefined;
      }
      activeUploadCount++;

      try {
        if (matchesStoragePath(importablePaths, path)) {
          targetDirectory = await getStorageDirectory(parentPath, storageDirHandle, true);
          for await (const entryName of targetDirectory.keys()) {
            if (entryName.toLowerCase() !== fileInfo.file.name.toLowerCase()) continue;
            if (overwriteMode === OverwriteMode.None) {
              const result = await new Promise<number>((resolve) => {
                messageBoxApi.show(strings.get('GUI:ConfirmOverwriteFile', parentPath.join('/') || '/', fileInfo.file.name), [
                  { label: strings.get('GUI:Yes'), onClick: () => resolve(1) },
                  { label: strings.get('GUI:YesToAll'), onClick: () => resolve(2) },
                  { label: strings.get('GUI:No'), onClick: () => resolve(0) },
                  { label: strings.get('GUI:Cancel'), onClick: () => resolve(-1) },
                ]);
              });
              if (2 === result) overwriteMode = OverwriteMode.OverwriteAll;
              else if (-1 === result) overwriteMode = OverwriteMode.SkipAll;
              if (result <= 0) skipFile = true;
            } else if (overwriteMode === OverwriteMode.SkipAll) {
              skipFile = true;
            }
            break;
          }
        } else {
          skipFile = true;
        }

        if (skipFile) {
          console.log('File skipped: ' + path);
        } else {
          console.log('Uploading file: ' + path);
          fileExplorer?.SetNamedStatusBarText('message', strings.get('GUI:Uploading', path));
          let fileName = fileInfo.file.name;
          if (matchesStoragePath(lowercasePaths, path)) fileName = fileName.toLowerCase();
          await new RealFileSystemDir(targetDirectory!).writeFile(fileInfo.file, fileName);
          uploadedFile = true;
          console.log('File uploaded: ' + path);
        }
      } catch (error) {
        console.error(error);
        const status = 'QuotaExceededError' === getStorageErrorName(error) ? strings.get('GUI:UploadFailedQuota') : strings.get('GUI:UploadFailed');
        fileExplorer?.SetNamedStatusBarText('message', "<font color='red'>" + status + '</font>', 1e4);
      }

      activeUploadCount--;
      if (!activeUploadCount) {
        resetUploadTimeout = setTimeout(() => {
          overwriteMode = OverwriteMode.None;
          fileExplorer?.SetNamedStatusBarText('message', strings.get('GUI:UploadFinished'), 2e3);
        }, 1e3);
      }
      callback(false);
      if (fileExplorer && uploadedFile) {
        fileExplorer.RefreshFolders(true);
        await updateStorageQuota();
        if (!hasNotifiedFileSystemChange) {
          hasNotifiedFileSystemChange = true;
          onFileSystemChange();
        }
      }
    };

    const onInitDownload: NonNullable<FileExplorerOptions['oninitdownload']> = (_callback, folder, _ids, entries) => {
      if (1 === entries.length && 'file' === entries[0].type) {
        fileExplorer!.OpenSelectedItems();
        return;
      }

      void (async () => {
        const destination = await FileSystemAccess.showSaveFilePicker({ suggestedName: 'cdexport.zip' });
        const sourceDirectory = await getStorageDirectory(folder.GetPathIDs(), storageDirHandle);
        const zip = new Zip();
        const appendDirectory = async (
          directory: StorageDirectoryHandle,
          path: string,
          appendFile: (file: File, filePath: string) => Promise<void>,
        ): Promise<void> => {
          for await (const entry of directory.values()) {
            if ('directory' === entry.kind) {
              await appendDirectory((entry as StorageDirectoryHandle), path + '/' + entry.name, appendFile);
            } else {
              await appendFile(await entry.getFile(), path + '/' + entry.name);
            }
          }
        };
        const abortController = new AbortController();
        const tracker = fileExplorer!.CreateProgressTracker(() => {
          try {
            abortController.abort();
          } catch {}
        });
        tracker.queueditems = entries.length;
        tracker.showbyterate = true;
        const appendFile = async (file: File, path: string): Promise<void> => {
          zip.startFile(path, file.lastModified);
          const reader = file.stream().getReader();
          for (;;) {
            const { done, value } = await reader.read();
            if (done) break;
            zip.appendData(value!);
            await sleep(0);
          }
          zip.endFile();
          tracker.totalbytes += file.size;
        };
        const loadingTimeout = setTimeout(() => {
          messageBoxApi.show(strings.get('GUI:CreatingArchive'), strings.get('GUI:Cancel'), () => {
            try {
              tracker.cancelcallback();
            } catch (error) {
              console.error(error);
            }
          });
        }, 1e3);

        try {
          await Promise.all([
            (async () => {
              for (const { id, type } of entries) {
                if ('folder' === type) {
                  const directory = (await sourceDirectory.getDirectoryHandle(id)) as StorageDirectoryHandle;
                  await appendDirectory(directory, id, appendFile);
                } else {
                  const file = await (await sourceDirectory.getFileHandle(id)).getFile();
                  await appendFile(file, id);
                }
                tracker.itemsdone++;
              }
              zip.finish();
            })(),
            (async () => {
              const writable = await destination.createWritable();
              await zip.outputStream.pipeTo(writable, { signal: abortController.signal });
            })(),
          ]);
          console.log('ZIP file saved successfully.');
          fileExplorer?.RemoveProgressTracker(tracker, strings.get('GUI:DownloadFinished'));
        } catch (error) {
          clearTimeout(loadingTimeout);
          if ('AbortError' !== getStorageErrorName(error)) {
            console.error(error);
            fileExplorer?.RemoveProgressTracker(tracker, strings.get('GUI:DownloadFailed'));
            await messageBoxApi.alert(strings.get('GUI:DownloadFailed'), strings.get('GUI:OK'));
          } else {
            fileExplorer?.RemoveProgressTracker(tracker, strings.get('GUI:DownloadAborted'));
          }
        } finally {
          clearTimeout(loadingTimeout);
          messageBoxApi.destroy();
        }
      })().catch((error) => {
        if ('AbortError' !== getStorageErrorName(error)) console.error(error);
      });
    };

    const onOpenFile: NonNullable<FileExplorerOptions['onopenfile']> = (folder, entry) => {
      void (async () => {
        const directory = await getStorageDirectory(folder.GetPathIDs(), storageDirHandle);
        const file = await (await directory.getFileHandle(entry.id)).getFile();
        const destination = await FileSystemAccess.showSaveFilePicker({ suggestedName: file.name });
        const writable = await destination.createWritable();
        try {
          await writable.write(file);
          await writable.close();
        } catch (error) {
          await writable.abort();
          throw error;
        }
      })().catch((error) => {
        if ('AbortError' !== getStorageErrorName(error)) console.error(error);
      });
    };

    const onRefresh: NonNullable<FileExplorerOptions['onrefresh']> = (folder) => {
      void (async () => {
        const directory = await getStorageDirectory(folder.GetPathIDs(), storageDirHandle);
        const entries = await listStorageEntries(directory, folder.GetPathIDs().join('/'));
        if (!fileExplorer?.IsDestroyed()) folder.SetEntries(entries);
      })().catch((error) => {
        console.error(error);
      });
    };

    void (async () => {
      messageBoxApi.show(strings.get('GUI:LoadingEx'), undefined);
      try {
        await Promise.all([
          import('../../../../vendor/file-explorer.js'),
          new CssLoader(document).load(jsAssetUrl('file-explorer.css')),
        ]);
        if (destroyed) return;

        const initialPath: NonNullable<FileExplorerOptions['initpath']> = [['', '/', { canmodify: matchesStoragePath(modifiablePaths, '/') }]];
        if (startIn) {
          let path = '';
          for (const segment of startIn.split('/')) {
            path += '/' + segment;
            initialPath.push([segment, segment, { canmodify: matchesStoragePath(modifiablePaths, path) }]);
          }
        }

        fileExplorer = new window.FileExplorer(rootRef.current!, {
          initpath: initialPath,
          onrefresh: onRefresh,
          onopenfile: onOpenFile,
          concurrentuploads: 1,
          oninitupload: onInitUpload,
          oninitdownload: onInitDownload,
          onnewfolder: onNewFolder,
          ondelete: onDelete,
        });
        await updateStorageQuota();
      } finally {
        messageBoxApi.destroy();
      }
    })().catch((error) => {
      console.error(error);
    });

    return () => {
      destroyed = true;
      fileExplorer?.Destroy();
      fileExplorer = undefined;
      if (resetUploadTimeout) clearTimeout(resetUploadTimeout);
    };
  }, []);

  return React.default.createElement('div', { ref: rootRef, className: 'storage-explorer' });
};
