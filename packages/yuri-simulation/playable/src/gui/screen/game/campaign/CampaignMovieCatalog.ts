import type { IniSection } from '../../../../data/IniSection';
import type { CampaignCinemaMode } from '../../../../game/campaign/CampaignCinemaPreference';
import { getCampaignMission } from '../../../../game/campaign/CampaignMission';

export function shouldPlayCampaignMovies(
  singlePlayer: boolean,
  options: { campaignId?: string; campaignCinemaMode?: CampaignCinemaMode },
): boolean {
  return singlePlayer && options.campaignCinemaMode === 'immersive' && getCampaignMission(options.campaignId)?.edition === 'yuri';
}

export function campaignMovieStem(name: string | undefined): string | undefined {
  const stem = name?.trim().toLowerCase().replace(/\.bik$/, '');
  return stem && /^[a-z0-9_-]+$/.test(stem) ? stem : undefined;
}

/** Read_Movies (0x00674550) stores unique values in ARTMD.INI section order. */
export function readCampaignMovieCatalog(section: IniSection | undefined): readonly string[] {
  if (!section) return [];
  const names = new Map<string, string>();
  for (const key of section.entries.keys()) {
    const name = section.getString(key).slice(0, 31);
    const lookup = name.toLowerCase();
    if (lookup && !names.has(lookup)) names.set(lookup, name);
  }
  return [...names.values()];
}

export function getCampaignMovieUrl(base: string, stem: string): string {
  const root = new URL(base, globalThis.location?.href);
  if (!root.pathname.endsWith('/')) root.pathname += '/';
  const movie = new URL(`movies/${stem}.mp4`, root);
  // Cache encoded movies independently of the original Bink filenames.
  movie.searchParams.set('v', 'yuri-1.001-web-1');
  return movie.href;
}
