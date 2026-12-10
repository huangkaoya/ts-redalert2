declare module 'threads' {
  const spawnedThreadBrand: unique symbol;
  export interface SpawnedThread {
    readonly [spawnedThreadBrand]: true;
  }
  export function Pool<WorkerLibrary>(
    workerFactory: () => Promise<WorkerLibrary>,
    size: number,
  ): unknown;
  export function spawn<WorkerLibrary>(worker: Worker): Promise<WorkerLibrary & SpawnedThread>;
  export const Thread: {
    terminate(thread: SpawnedThread): Promise<void>;
  };
}

declare module 'threads/worker' {
  export function expose(api: unknown): void;
  export function Transfer<T>(value: T, transferables: Transferable[]): T;
}
