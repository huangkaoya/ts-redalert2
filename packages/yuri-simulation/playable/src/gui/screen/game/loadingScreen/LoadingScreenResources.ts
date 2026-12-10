import { CancellationTokenSource, OperationCanceledError } from '@puzzl/core/lib/async/cancellation';
import { Engine } from '../../../../engine/Engine';
import { EngineType } from '../../../../engine/EngineType';
import { OBS_COUNTRY_NAME } from '../../../../game/gameopts/constants';
import type { VirtualFile } from '../../../../data/vfs/VirtualFile';
import type { ArchiveLeaseGroup } from '../../../../data/vfs/Archive';

export interface LoadingScreenResourcePlayerInfo {
  readonly name: string;
  readonly country?: { readonly name: string };
}

export interface PreparedLoadingScreenBackground {
  readonly image: VirtualFile;
  readonly palette: VirtualFile;
}

export interface LoadingScreenBackground {
  readonly countryName: string;
  readonly image: string | undefined;
  readonly palette: string | undefined;
}

const loadingShpByCountry = new Map<string, string>()
  .set('Americans', 'ls800ustates.shp')
  .set('French', 'ls800france.shp')
  .set('Germans', 'ls800germany.shp')
  .set('British', 'ls800ukingdom.shp')
  .set('Russians', 'ls800russia.shp')
  .set('Confederation', 'ls800cuba.shp')
  .set('Africans', 'ls800libya.shp')
  .set('Arabs', 'ls800iraq.shp')
  .set('Alliance', 'ls800korea.shp')
  .set('YuriCountry', 'ls800yuri.shp')
  .set(OBS_COUNTRY_NAME, 'ls800obs.shp');

const yurisRevengePaletteByCountry = new Map<string, string>()
  .set('Americans', 'mplsu.pal')
  .set('French', 'mplsf.pal')
  .set('Germans', 'mplsg.pal')
  .set('British', 'mplsuk.pal')
  .set('Russians', 'mplsr.pal')
  .set('Confederation', 'mplsc.pal')
  .set('Africans', 'mplsl.pal')
  .set('Arabs', 'mplsi.pal')
  .set('Alliance', 'mplsk.pal')
  .set('YuriCountry', 'mpyls.pal')
  .set(OBS_COUNTRY_NAME, 'mplsobs.pal');

/** Shared by the asynchronous preparation and the original synchronous UI construction. */
export function resolveLoadingScreenBackground(
  playerName: string | undefined,
  playerInfos: readonly LoadingScreenResourcePlayerInfo[],
): LoadingScreenBackground {
  const player = playerName ? playerInfos.find(info => info.name === playerName) : undefined;
  const countryName = player?.country?.name ?? OBS_COUNTRY_NAME;
  return {
    countryName,
    image: loadingShpByCountry.get(countryName),
    palette: Engine.getActiveEngine() === EngineType.YurisRevenge
      ? yurisRevengePaletteByCountry.get(countryName)
      : player?.country ? 'mpls.pal' : 'mplsobs.pal',
  };
}

/** Owns only the current loading screen's original SHP and palette, never an enclosing MIX. */
export class LoadingScreenResources {
  private lease: ArchiveLeaseGroup | undefined;
  private background: PreparedLoadingScreenBackground | undefined;
  private readonly cancellation = new CancellationTokenSource();

  async prepare(
    playerName: string | undefined,
    playerInfos: readonly LoadingScreenResourcePlayerInfo[],
    cdn: boolean,
  ): Promise<void> {
    this.cancellation.token.throwIfCancelled();
    const background = resolveLoadingScreenBackground(playerName, playerInfos);
    if (!background.image) return;
    const vfs = Engine.vfs;
    if (!vfs) throw new Error('Loading screen resources require an initialized VFS');
    // Preserve the CDN screen's existing decision: use the original source only
    // when both files exist; otherwise the configured PNG remains the background.
    if (cdn && (!vfs.fileExists(background.image) || !background.palette || !vfs.fileExists(background.palette))) return;
    if (!background.palette) throw new Error(`Missing loading palette for country ${background.countryName}`);
    const lease = await vfs.ensureFiles([background.image, background.palette]);
    try { this.cancellation.token.throwIfCancelled(); }
    catch (error) { lease.release(); throw error; }
    const image = lease.files.get(background.image);
    const palette = lease.files.get(background.palette);
    if (!image || !palette) { lease.release(); throw new Error('Loading background lease did not include its requested files'); }
    this.lease?.release();
    this.lease = lease;
    this.background = { image, palette };
  }

  cancel(): never {
    this.dispose();
    throw new OperationCanceledError(this.cancellation.token);
  }

  getPreparedBackground(): PreparedLoadingScreenBackground | undefined {
    return this.background;
  }

  dispose(): void {
    if (!this.cancellation.token.isCancelled()) this.cancellation.cancel();
    const lease = this.lease;
    this.lease = undefined;
    this.background = undefined;
    lease?.release();
  }
}
