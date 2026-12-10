interface SevenZipFsNodeBase {
  name: string;
  isFolder?: boolean;
}

export interface SevenZipFsDirectoryNode extends SevenZipFsNodeBase {
  contents: Record<string, SevenZipFsNode>;
}

export interface SevenZipFsFileNode extends SevenZipFsNodeBase {
  contents: ArrayBufferView;
  usedBytes: number;
}

export type SevenZipFsNode = SevenZipFsDirectoryNode | SevenZipFsFileNode;

export interface SevenZipFs {
  chdir(path: string): void;
  chmod(path: string, mode: number): void;
  close(file: unknown): void;
  cwd(): string;
  lookupPath(path: string): { node: SevenZipFsNode };
  open(path: string, flags: string): unknown;
  readFile(path: string): Uint8Array;
  stat(path: string): { size: number };
  unlink(path: string): void;
  write(
    file: unknown,
    data: Uint8Array,
    offset: number,
    length: number,
    position?: number,
    canOwn?: boolean,
  ): void;
}

export interface SevenZipInstance {
  FS: SevenZipFs;
  callMain(args: string[]): void;
}
