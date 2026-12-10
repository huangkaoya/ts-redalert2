interface RealFileSystemDirLike<TFile> {
  containsEntry(fileName: string): Promise<boolean>;
  getRawFile(fileName: string): Promise<TFile>;
}

type AsyncResourceFactory<TFile, TResource> = (file: TFile) => Promise<TResource> | TResource;

export class LazyAsyncResourceCollection<TResource, TFile = unknown> {
  private rfsDir?: RealFileSystemDirLike<TFile>;
  private readonly resources = new Map<string, TResource>();
  private generation = 0;

  constructor(
    private readonly resourceFactory: AsyncResourceFactory<TFile, TResource>,
    private readonly cache = true,
  ) {}

  setDir(rfsDir: RealFileSystemDirLike<TFile> | undefined): void {
    this.rfsDir = rfsDir;
    this.generation++;
  }

  set(fileName: string, resource: TResource): void {
    this.resources.set(fileName, resource);
  }

  async has(fileName: string): Promise<boolean> {
    return !!this.resources.has(fileName) || ((await this.rfsDir?.containsEntry(fileName)) ?? false);
  }

  async get(fileName: string): Promise<TResource | undefined> {
    let resource = this.resources.get(fileName);
    const rfsDir = this.rfsDir;
    const generation = this.generation;
    if (!resource && rfsDir && (await rfsDir.containsEntry(fileName))) {
      resource = await this.resourceFactory(await rfsDir.getRawFile(fileName));
      if (this.cache && generation === this.generation) this.resources.set(fileName, resource);
    }
    return resource;
  }

  clear(): void {
    this.generation++;
    this.resources.clear();
  }
}
