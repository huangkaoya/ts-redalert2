import { version } from '../version';

/** Diagnostic release identity; the engine version remains a simulation compatibility key. */
export function resolveDiagnosticBuildVersion(clientVersion: string = version): string {
  return typeof __RA2WEB_ASSET_VERSION__ === 'string' && __RA2WEB_ASSET_VERSION__
    ? __RA2WEB_ASSET_VERSION__
    : clientVersion;
}
