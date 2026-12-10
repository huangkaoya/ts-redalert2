import './runtime/tslib-helpers';
import './vendor/three-setup';
import './runtime/lzo1x';
import './runtime/growingpacker';
import './runtime/fullscreen-api-polyfill';
import { installConfiguredSimCore } from '#werhd-sim-core';
import { fetchWithRetry } from './network/retryFetch';

const expectedBuild = window.__ra2webStartupDiagnostic?.snapshot().assetVersion;
const actualBuild = typeof __RA2WEB_ASSET_VERSION__ === 'string' ? __RA2WEB_ASSET_VERSION__ : 'dev';
const matchingBuild = !expectedBuild || expectedBuild === actualBuild;
if (!matchingBuild) window.__ra2webStartupLoadCheck?.fail('客户端构建不一致，请重新加载', new Error(`HTML/app build mismatch: ${expectedBuild}/${actualBuild}`));

async function startApplication(): Promise<void> {
  // A new navigation must verify the current release even when an older SW or
  // HTTP cache supplied the shell. Query parameters alone cannot prove freshness.
  if (typeof __RA2WEB_RUNTIME_ASSETS__ !== 'undefined') {
    const versionUrl = new URL(/* @vite-ignore */ '../version.json', import.meta.url);
    // This small request decides whether the client may start at all, so a
    // single dropped connection must not end the startup.
    const response = await fetchWithRetry(
      (_attempt, signal) => {
        // Legacy controllers may fall back to a cached version.json even for
        // no-store requests. A fresh check key prevents that historical cache hit.
        versionUrl.searchParams.set('check', String(Date.now()));
        return fetch(versionUrl, { cache: 'no-store', signal });
      },
      {
        beginDownload: window.__ra2webStartupLoadCheck?.beginDownload,
        onRecovered: (failures) =>
          window.__ra2webStartupLoadCheck?.observe?.(
            'retry-recovered',
            `Client version check recovered after ${failures.length} failed attempt(s); last: ${failures[failures.length - 1]}`,
            versionUrl.href,
            'client-recovery',
          ),
      },
    );
    if (!response.ok) throw new Error(`Client version check failed: HTTP ${response.status}`);
    const published = await response.json();
    if (typeof published.assetVersion !== 'string' || !published.assetVersion) throw new Error('Client version manifest is invalid');
    if (published.assetVersion !== actualBuild) {
      const latestPage = new URL(window.location.href);
      if (latestPage.searchParams.get('clientBuild') !== published.assetVersion) {
        // No application or match has started yet. Refresh this stale shell
        // once using the confirmed latest release as its HTTP cache key.
        latestPage.searchParams.set('clientBuild', published.assetVersion);
        window.location.replace(latestPage.href);
        return;
      }
      window.__ra2webStartupLoadCheck?.fail('客户端已更新，请重新加载', new Error('Published client build mismatch'));
      return;
    }
  }
  await installConfiguredSimCore();
  // Renderer modules read the legacy globals as they evaluate.
  const [{ Application }, { installWerhdClient }] = await Promise.all([
    import('./Application'),
    import('./game/api/WerhdClient'),
    import('./FullscreenParityPatch'),
    import('./VirtualJoystickPatch'),
  ]);
  installWerhdClient(window);
  if (!document.body) {
    await new Promise<void>(resolve => document.addEventListener('DOMContentLoaded', () => resolve(), { once: true }));
  }
  await new Application().main();
}

if (window.browserSupported !== false && matchingBuild) {
  void startApplication().catch(error => {
    window.__ra2webStartupLoadCheck?.fail('客户端初始化失败，请重新加载', error);
  });
}
