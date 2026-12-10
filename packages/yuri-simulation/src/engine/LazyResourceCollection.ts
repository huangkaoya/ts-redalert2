import { attachBinaryReadDiagnostic } from '../diagnostics/BinaryReadDiagnostic';

interface VirtualFileSystemLike<TFile> {
  fileExists(fileName: string): boolean;
  openFile(fileName: string): TFile;
}

type ResourceFactory<TFile, TResource> = (file: TFile) => TResource;

export class LazyResourceCollection<TResource, TFile = unknown> {
  private vfs?: VirtualFileSystemLike<TFile>;
  private readonly resources = new Map<string, TResource>();
  private explicitPreparation = new Map<string, number>();

  constructor(private readonly resourceFactory: ResourceFactory<TFile, TResource>) {}

  setVfs(vfs: VirtualFileSystemLike<TFile> | undefined): void {
    this.vfs = vfs;
    if (!vfs) this.explicitPreparation = new Map();
  }

  set(fileName: string, resource: TResource): void {
    this.resources.set(fileName, resource);
  }

  /** Reads only the parsed cache; never performs synchronous VFS I/O. */
  peek(fileName: string): TResource | undefined {
    return this.resources.get(fileName);
  }

  has(fileName: string): boolean {
    return !!this.resources.has(fileName) || (this.vfs?.fileExists(fileName) ?? false);
  }

  /** A leased representation must not be silently parsed by the eager factory. */
  requireExplicitPreparation(fileName: string): () => void {
    const explicitPreparation = this.explicitPreparation;
    explicitPreparation.set(fileName, (explicitPreparation.get(fileName) ?? 0) + 1);
    let released = false;
    return () => {
      if (released) return;
      released = true;
      const remaining = (explicitPreparation.get(fileName) ?? 1) - 1;
      if (remaining) explicitPreparation.set(fileName, remaining);
      else explicitPreparation.delete(fileName);
    };
  }

  get(fileName: string): TResource | undefined {
    let resource = this.resources.get(fileName);
    if (!resource && this.explicitPreparation.has(fileName))
      throw new ResourceNotResidentError(fileName, 'explicit resource preparation');
    if (!resource && this.vfs?.fileExists(fileName)) {
      const file = this.vfs.openFile(fileName);
      try { resource = this.resourceFactory(file); }
      catch (error) { throw attachBinaryReadDiagnostic(error, file, 'lazy-resource-parse'); }
      this.resources.set(fileName, resource);
    }
    return resource;
  }

  clear(fileName?: string): void {
    if (fileName) this.resources.delete(fileName);
    else this.resources.clear();
  }
}
import { ResourceNotResidentError } from '../data/vfs/ResourceNotResidentError';
