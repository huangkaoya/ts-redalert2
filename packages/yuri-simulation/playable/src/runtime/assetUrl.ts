export function currentAssetVersion(): string {
  return typeof __RA2WEB_ASSET_VERSION__ === 'string' && __RA2WEB_ASSET_VERSION__ ? __RA2WEB_ASSET_VERSION__ : 'dev';
}

export function jsAssetUrl(fileName: string): string {
  const asset = runtimeAsset(fileName);
  if (asset) {
    const url = new URL(asset.fileName, import.meta.url);
    url.searchParams.set('v', currentAssetVersion());
    return url.href;
  }
  return `/js/${fileName}?v=${encodeURIComponent(currentAssetVersion())}`;
}

export function runtimeAsset(fileName: string): { fileName: string; integrity: string } | undefined {
  if (typeof __RA2WEB_RUNTIME_ASSETS__ === 'undefined') return undefined;
  const asset = __RA2WEB_RUNTIME_ASSETS__[fileName];
  if (!asset) throw new Error(`Runtime asset is not part of this build: ${fileName}`);
  return asset;
}
