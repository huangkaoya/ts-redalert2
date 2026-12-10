const ARCHIVED_OLD_CLIENT_PATH = /^\/old\/v(\d+\.\d+\.\d+)(?:\/|$)/;
export const RETURN_TO_CURRENT_CLIENT_KEY = 'ra2web-return-to-current';

export function archivedOldClientAppVersion(pathname: string): string | undefined {
  const match = ARCHIVED_OLD_CLIENT_PATH.exec(pathname);
  return match?.[1];
}

export function archivedClientResPath(pathname: string): string {
  const archivedVersion = archivedOldClientAppVersion(pathname);
  return archivedVersion ? `/old/v${archivedVersion}/res/` : 'res/';
}

export function isArchivedOldClientPath(pathname: string): boolean {
  return archivedOldClientAppVersion(pathname) !== undefined;
}

export function currentClientOwnsArchivedPath(appVersion: string, pathname: string): boolean {
  const archivedVersion = archivedOldClientAppVersion(pathname);
  return archivedVersion === undefined || archivedVersion === appVersion;
}

export function markReturnToCurrentClient(): void {
  sessionStorage.setItem(RETURN_TO_CURRENT_CLIENT_KEY, '1');
}

export function consumeReturnToCurrentClient(): boolean {
  if (sessionStorage.getItem(RETURN_TO_CURRENT_CLIENT_KEY) !== '1') return false;
  sessionStorage.removeItem(RETURN_TO_CURRENT_CLIENT_KEY);
  return true;
}

export function shouldReturnToCurrentClient(): boolean {
  if (window.opener) return false;
  if (sessionStorage.getItem(RETURN_TO_CURRENT_CLIENT_KEY) === '1') return true;
  return window.history.length > 1 && document.referrer.startsWith(window.location.origin);
}

export function returnToCurrentClient(): void {
  consumeReturnToCurrentClient();
  window.location.assign('/');
}
