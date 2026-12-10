import { isArchivedOldClientPath } from './oldClientScope';
import { applyPendingPwaUpdate, getControllingServiceWorkerVersion, getCurrentAssetVersion } from './registerServiceWorker';

export function requestOnlineClientUpdate(
  messageBoxApi: { show(message: string, button?: string, onClose?: () => void): void },
  strings: { get(key: string): string },
): void {
  messageBoxApi.show(strings.get('TS:MustUpdateToPlayOnline'), strings.get('GUI:Update'), () => {
    void applyPendingPwaUpdate();
  });
}

export async function jsMatchesControllingServiceWorker(): Promise<boolean> {
  // Versioned requests, each bundle's build guard and the entry integrity check
  // bind executable bytes independently of the SW controlling this tab.
  if (typeof __RA2WEB_RUNTIME_ASSETS__ !== 'undefined') return true;
  if (!('serviceWorker' in navigator) || !navigator.serviceWorker.controller) {
    return true;
  }
  const swVersion = await getControllingServiceWorkerVersion();
  if (!swVersion) return false;
  return swVersion === getCurrentAssetVersion();
}

export async function blockUntilGenerationMatches(): Promise<boolean> {
  if (isArchivedOldClientPath(window.location.pathname)) return true;
  if (await jsMatchesControllingServiceWorker()) return true;
  await applyPendingPwaUpdate();
  return false;
}
