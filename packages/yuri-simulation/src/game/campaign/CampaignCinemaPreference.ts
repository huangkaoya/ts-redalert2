export type CampaignCinemaMode = 'fast' | 'immersive';

export const campaignCinemaModeStorageKey = 'ra2web.campaignCinemaMode';

let sessionMode: CampaignCinemaMode | undefined;

export function getCampaignCinemaMode(): CampaignCinemaMode {
  if (sessionMode) return sessionMode;
  try {
    const stored = globalThis.localStorage?.getItem(campaignCinemaModeStorageKey);
    return stored === 'immersive' ? 'immersive' : 'fast';
  } catch {
    return 'fast';
  }
}

export function setCampaignCinemaMode(mode: CampaignCinemaMode): void {
  sessionMode = mode;
  try {
    const storage = globalThis.localStorage;
    if (storage) {
      storage.setItem(campaignCinemaModeStorageKey, mode);
      sessionMode = undefined;
    }
  } catch {
    // Keep the choice for this tab when persistent storage is unavailable.
  }
}
