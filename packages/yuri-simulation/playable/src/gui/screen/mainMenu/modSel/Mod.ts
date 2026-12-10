import { ModStatus } from './ModStatus';
import type { ModMeta } from './ModMeta';

let __export_Mod: typeof r;
class r {
  status: ModStatus;
  meta: ModMeta;
  latestVersion: string | undefined;

  get id(): string {
    return this.meta.id;
  }
  get name(): string {
    return this.meta.name;
  }
  get supported(): boolean {
    return this.meta.supported;
  }
  constructor(e: ModMeta | undefined, t?: ModMeta) {
    if (e)
      t && t.version !== e.version
        ? ((this.status = ModStatus.UpdateAvailable),
          (this.meta = e.clone()),
          (this.meta.download = t.download),
          (this.meta.downloadSize = t.downloadSize),
          (this.meta.manualDownload = t.manualDownload),
          (this.latestVersion = t.version))
        : ((this.status = ModStatus.Installed), (this.meta = e), (this.latestVersion = e.version));
    else {
      if (((this.status = ModStatus.NotInstalled), !t))
        throw new Error('At least a local or remote meta must be specified');
      ((this.meta = t), (this.latestVersion = t.version));
    }
  }
  isInstalled(): boolean {
    return this.status !== ModStatus.NotInstalled;
  }
}
__export_Mod = r;
export type Mod = r;
export { __export_Mod as Mod };
