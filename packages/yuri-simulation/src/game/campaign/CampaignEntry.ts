export type CampaignEntry = 'ra2' | 'single-player';

export function readCampaignEntry(location: Pick<Location, 'search' | 'hash'>): CampaignEntry | undefined {
  if (location.hash && location.hash !== '#/' && location.hash !== '#') return undefined;
  const params = new URLSearchParams(location.search);
  if (params.get('campaign') === 'ra2') return 'ra2';
  if (params.get('singlePlayer') === '1') return 'single-player';
}

export function campaignEntryUrl(href: string, entry: CampaignEntry): string {
  const url = new URL(href);
  url.hash = '';
  url.searchParams.delete('campaign');
  url.searchParams.delete('singlePlayer');
  url.searchParams.delete('campaignMission');
  if (entry === 'ra2') url.searchParams.set('campaign', 'ra2');
  else url.searchParams.set('singlePlayer', '1');
  return url.href;
}

export function goToCampaignEntry(entry: CampaignEntry): void {
  window.location.assign(campaignEntryUrl(window.location.href, entry));
}
