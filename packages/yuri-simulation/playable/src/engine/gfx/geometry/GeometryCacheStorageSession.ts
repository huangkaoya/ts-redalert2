import type { RealFileSystemDir } from '../../../data/vfs/RealFileSystemDir';
import type { SelectedCacheStorage } from '../../gameRes/SelectedCacheStorage';
import { GeometryCacheCapabilityError } from './CommittedVxlGeometryStore';

function active(signal: AbortSignal): void {
  if (signal.aborted) throw signal.reason;
}

/** One GUI borrows the selected root; it neither selects nor closes an adapter. */
export class GeometryCacheStorageSession {
  private readonly controller = new AbortController();
  private opening?: Promise<RealFileSystemDir>;
  readonly signal = this.controller.signal;

  constructor(private readonly storage: SelectedCacheStorage | undefined, private readonly cacheDirectoryName: string) {}

  getDirectory = (): Promise<RealFileSystemDir> => {
    if (this.signal.aborted) return Promise.reject(this.signal.reason);
    if (!this.opening) this.opening = this.openDirectory();
    return this.opening;
  };

  private async openDirectory(): Promise<RealFileSystemDir> {
    active(this.signal);
    if (this.storage?.state !== 'available') {
      throw new GeometryCacheCapabilityError(
        '未能取得本地缓存目录，无法准备对战资源。',
        this.storage && Object.prototype.hasOwnProperty.call(this.storage, 'failure')
          ? { cause: this.storage.failure } : undefined,
      );
    }
    const directory = await this.storage.rootDirectory.getOrCreateDirectory(this.cacheDirectoryName, true);
    active(this.signal);
    return directory;
  }

  close(): void {
    if (!this.signal.aborted) this.controller.abort(new DOMException('Geometry cache GUI session closed', 'AbortError'));
  }
}

/** Join only operation ownership; no retries and no alternate storage path. */
export async function withGeometryCacheSession<T>(
  session: AbortSignal | undefined,
  operation: AbortSignal | undefined,
  run: (signal: AbortSignal | undefined) => Promise<T>,
): Promise<T> {
  if (!session) return run(operation);
  active(session);
  if (!operation || operation === session) return run(session);
  active(operation);
  const joined = new AbortController();
  const fromSession = () => joined.abort(session.reason);
  const fromOperation = () => joined.abort(operation.reason);
  session.addEventListener('abort', fromSession, { once: true });
  operation.addEventListener('abort', fromOperation, { once: true });
  try { return await run(joined.signal); }
  finally {
    session.removeEventListener('abort', fromSession);
    operation.removeEventListener('abort', fromOperation);
  }
}
