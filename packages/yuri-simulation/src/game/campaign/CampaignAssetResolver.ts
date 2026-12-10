import type { CampaignEdition } from './CampaignMission';

export interface CampaignAssetUrlResolver {
  getObjectUrl(path: string, mimeType?: string): string;
}

const cssAssets = {
  '--campaign-allied-choice-strip': 'campaign/ui/allied-choice-strip.png',
  '--campaign-training-choice-strip': 'campaign/ui/training-choice-strip.png',
  '--campaign-soviet-choice-strip': 'campaign/ui/soviet-choice-strip.png',
  '--campaign-difficulty-progress-tile': 'campaign/ui/difficulty-progress-tile.png',
  '--campaign-loading-progress-frame': 'campaign/ui/loading-progress-frame.png',
} as const;

let assetResolver: CampaignAssetUrlResolver | undefined;
let reportedMissingResolver = false;

function assertLogicalPath(path: string): void {
  if (!path || path.startsWith('/') || path.includes('\\') || path.split('/').includes('..')) {
    throw new Error(`Invalid campaign asset path "${path}"`);
  }
}

function cssUrl(value: string): string {
  return `url("${value.replaceAll('\\', '\\\\').replaceAll('"', '\\"')}")`;
}

function syncCssAssetUrls(edition: CampaignEdition): void {
  const style = globalThis.document?.documentElement?.style;
  if (!style) return;
  for (const [property, path] of Object.entries(cssAssets)) {
    if (!assetResolver || (edition === 'yuri' && property === '--campaign-training-choice-strip')) {
      style.removeProperty(property);
      continue;
    }
    style.setProperty(property, cssUrl(assetResolver.getObjectUrl(path, 'image/png')));
  }
}

/**
 * Installs the resolver owned by CampaignResourceManager.
 *
 * Object URL lifetime remains owned by the manager. Passing `undefined` removes
 * all campaign CSS URLs so a deactivated pack cannot leak into other screens.
 */
export function setCampaignAssetResolver(resolver?: CampaignAssetUrlResolver, edition: CampaignEdition = 'ra2'): void {
  assetResolver = resolver;
  reportedMissingResolver = false;
  syncCssAssetUrls(edition);
}

/** Resolves one stable logical path from the active campaign resource layers. */
export function resolveCampaignAssetUrl(path: string, mimeType?: string): string {
  assertLogicalPath(path);
  if (!assetResolver) {
    if (!reportedMissingResolver) {
      reportedMissingResolver = true;
      console.error('Campaign assets were requested before the campaign resource pack was activated.');
    }
    return '';
  }
  return assetResolver.getObjectUrl(path, mimeType);
}
