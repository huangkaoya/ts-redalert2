import { showOpenFilePicker } from 'file-system-access';
import { FileNotFoundError } from '../../data/vfs/FileNotFoundError';
import { IOError } from '../../data/vfs/IOError';

type ArchivePickerResult = FileSystemFileHandle | FileSystemFileHandle[];
type FilePickerFn = (options: OpenFilePickerOptions) => Promise<ArchivePickerResult>;

export type OpenFilePickOptions = {
  description: string;
  extensions: readonly string[];
  mimeTypes?: readonly string[];
};

const ARCHIVE_PICK: OpenFilePickOptions = {
  description: 'Archive',
  extensions: ['rar', 'zip', 'tar', 'gz', 'bz', 'bz2', 'xz', '7z', 'exe'],
  mimeTypes: [
    'application/vnd.rar',
    'application/zip',
    'application/x-tar',
    'application/gzip',
    'application/x-bzip',
    'application/x-bzip2',
    'application/x-xz',
    'application/x-7z-compressed',
    'application/octet-stream',
  ],
};

function isAbortError(error: object): boolean {
  return 'name' in error && error.name === 'AbortError';
}

function abortPicker(): DOMException {
  return new DOMException('The user aborted a request.', 'AbortError');
}

function dottedExtensions(extensions: readonly string[]): string[] {
  return extensions.map((ext) => (ext.startsWith('.') ? ext : `.${ext}`));
}

function isPickedFileHandleList(
  result: FileSystemFileHandle | readonly FileSystemFileHandle[],
): result is readonly FileSystemFileHandle[] {
  return Array.isArray(result);
}

function pickFileFromHtmlInput(accept: string): Promise<File | undefined> {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = accept;
  input.multiple = false;
  input.style.position = 'fixed';
  input.style.top = '-100000px';
  input.style.left = '-100000px';
  document.body.appendChild(input);

  return new Promise((resolve) => {
    let settled = false;
    const finish = (file: File | undefined) => {
      if (settled) return;
      settled = true;
      input.removeEventListener('change', onChange);
      input.removeEventListener('cancel', onCancel);
      input.remove();
      resolve(file);
    };
    const onChange = () => {
      const files = input.files;
      finish(files && files.length > 0 ? files.item(0) ?? undefined : undefined);
    };
    const onCancel = () => finish(undefined);
    input.addEventListener('change', onChange);
    input.addEventListener('cancel', onCancel);
    input.click();
  });
}

let __export_FileSystemUtil: typeof a;
class a {
  static async getDirContents(directory: FileSystemDirectoryHandle): Promise<FileSystemHandle[]> {
    const entries: FileSystemHandle[] = [];
    try {
      for await (const entry of directory.values()) entries.push(entry);
    } catch (error: unknown) {
      if ((error as { name: string }).name === 'NotFoundError')
        throw new FileNotFoundError(`Directory "${directory.name}" not found`, {
          cause: error,
        });
      if (error instanceof DOMException)
        throw new IOError(`Directory "${directory.name}" could not be read (${error.name})`, {
          cause: error,
        });
      throw error;
    }
    return entries;
  }

  static async listDir(directory: FileSystemDirectoryHandle): Promise<string[]> {
    const entries: string[] = [];
    try {
      for await (const entry of directory.keys()) entries.push(entry);
    } catch (error: unknown) {
      if ((error as { name: string }).name === 'NotFoundError')
        throw new FileNotFoundError(`Directory "${directory.name}" not found`, {
          cause: error,
        });
      if (error instanceof DOMException)
        throw new IOError(`Directory "${directory.name}" could not be read (${error.name})`, {
          cause: error,
        });
      throw error;
    }
    return entries;
  }

  static firstPickedFileHandle(
    result: FileSystemFileHandle | readonly FileSystemFileHandle[] | undefined,
  ): FileSystemFileHandle | undefined {
    if (result === undefined) return undefined;
    if (isPickedFileHandleList(result)) return result[0];
    return result;
  }

  static htmlFileAccept(extensions: readonly string[]): string {
    return dottedExtensions(extensions).join(',');
  }

  static pickerAcceptRecord(
    extensions: readonly string[],
    mimeTypes: readonly string[],
  ): Record<string, string[]> {
    const dotted = dottedExtensions(extensions);
    const accept: Record<string, string[]> = {};
    for (const mime of mimeTypes) accept[mime] = dotted;
    return accept;
  }

  static prefersHtmlFileInput(): boolean {
    if (typeof navigator === 'undefined') return false;
    if (/Android|iPhone|iPad|iPod|Mobile|Windows Phone|webOS/i.test(navigator.userAgent)) return true;
    if (typeof window === 'undefined' || window.top === window) return false;
    // Native pickers reject cross-origin subframes. Unknown ancestry also uses the HTML picker.
    const { origin, ancestorOrigins } = window.location;
    return (
      !origin ||
      origin === 'null' ||
      !ancestorOrigins?.length ||
      ancestorOrigins.item(ancestorOrigins.length - 1) !== origin
    );
  }

  static async fileFromPickerResult(
    result: FileSystemFileHandle | readonly FileSystemFileHandle[] | undefined,
  ): Promise<File | undefined> {
    const handle = a.firstPickedFileHandle(result);
    if (!handle) return undefined;
    return handle.getFile();
  }

  static async pickOpenFile(
    options: OpenFilePickOptions,
    picker: FilePickerFn = showOpenFilePicker,
  ): Promise<File | undefined> {
    if (a.prefersHtmlFileInput()) return pickFileFromHtmlInput(a.htmlFileAccept(options.extensions));
    try {
      const mimeTypes = options.mimeTypes?.length ? options.mimeTypes : ['application/octet-stream'];
      const result = await picker({
        types: [
          {
            description: options.description,
            accept: a.pickerAcceptRecord(options.extensions, mimeTypes),
          },
        ],
      });
      return await a.fileFromPickerResult(result);
    } catch (error) {
      if (typeof error === 'object' && error !== null && isAbortError(error)) return undefined;
      if (error instanceof DOMException) {
        throw new IOError(`File could not be read (${error.name})`, {
          cause: error,
        });
      }
      throw error;
    }
  }

  static async pickArchiveFile(picker: FilePickerFn = showOpenFilePicker): Promise<File | undefined> {
    return a.pickOpenFile(ARCHIVE_PICK, picker);
  }

  static async showArchivePicker(picker: FilePickerFn = showOpenFilePicker): Promise<FileSystemFileHandle> {
    const handle = a.firstPickedFileHandle(
      await picker({
        types: [
          {
            description: ARCHIVE_PICK.description,
            accept: {
              'application/vnd.rar': ['.rar'],
              'application/zip': ['.zip'],
              'application/x-tar': ['.tar'],
              'application/gzip': ['.gz'],
              'application/x-bzip': ['.bz'],
              'application/x-bzip2': ['.bz2'],
              'application/x-xz': ['.xz'],
              'application/x-7z-compressed': ['.7z'],
              'application/octet-stream': ['.exe'],
            },
          },
        ],
      }),
    );
    if (!handle) throw abortPicker();
    return handle;
  }

  static polyfillGetFile(): void {
    const getFile = FileSystemFileHandle.prototype.getFile;
    FileSystemFileHandle.prototype.getFile = function (this: FileSystemFileHandle): Promise<File> {
      return getFile.call(this).then(
        (file) =>
          new File([file], this.name, {
            type: file.type,
            lastModified: file.lastModified,
          }),
      );
    };
  }
}
__export_FileSystemUtil = a;
export { __export_FileSystemUtil as FileSystemUtil };
