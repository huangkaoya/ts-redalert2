import { isArchivedOldClientPath } from './oldClientScope';

export type PwaUpdateController = {
  apply(): void;
  version: string;
};

const SERVICE_WORKER_URL = '/ra2web-sw.js';
const UPDATE_CHECK_INTERVAL_MS = 30 * 60 * 1000;
const GENERATION_APPLY_KEY = 'ra2web-generation-apply';
const MATCH_UPDATE_NOTICE_MS = 5000;

let updatePromptEl: HTMLDivElement | undefined;
let updatePromptLayerEl: HTMLDivElement | undefined;
let updatePromptMode: 'match' | 'required' | undefined;
let matchUpdateNoticeTimer: number | undefined;
let pendingUpdate: { version: string; worker?: ServiceWorker; recovery?: boolean } | undefined;
const announcedVersions = new Set<string>();
const matchNotifiedVersions = new Set<string>();
let updateBlocked = false;
let applyingUpdate = false;
let preparingUpdate = false;
let controllingCacheVersion: string | undefined;
let clientMessagesBound = false;
let registrationBound = false;
let activeRegistration: ServiceWorkerRegistration | undefined;
let versionCheckSequence = 0;
let deferredPrecacheRequested = false;

export function setPwaUpdateBlocked(blocked: boolean): void {
  if (updateBlocked === blocked) return;
  updateBlocked = blocked;
  presentPendingUpdate();
  // An update can arrive while the page stays visible for an entire match.
  if (!blocked && (registrationBound || activeRegistration)) void checkForServiceWorkerUpdate(activeRegistration);
}

function bindClientMessages(): void {
  if (clientMessagesBound) return;
  clientMessagesBound = true;
  navigator.serviceWorker.addEventListener('message', event => {
    if (event.data?.type === 'RA2WEB_QUERY_CLIENT_STATE') {
      event.ports[0]?.postMessage({
        type: 'RA2WEB_CLIENT_STATE', assetVersion: getCurrentAssetVersion(),
        cacheVersion: controllingCacheVersion, safeToUpdate: !updateBlocked,
      });
    }
  });
}

export function registerRa2WebServiceWorker(): void {
  if (registrationBound || isArchivedOldClientPath(window.location.pathname)) {
    return;
  }
  registrationBound = true;
  scheduleUpdateChecks();
  window.addEventListener('vite:preloadError', () => {
    void checkForServiceWorkerUpdate(activeRegistration);
  });
  window.addEventListener('ra2web:runtime-build-mismatch', event => {
    showRuntimeBuildMismatch((event as CustomEvent<{ actual?: string }>).detail?.actual);
  });
  if (!('serviceWorker' in navigator) || !window.isSecureContext) {
    void checkRemoteAssetVersion();
    return;
  }

  bindClientMessages();
  bindControllerReload();
  if (document.readyState === 'complete') void register();
  else window.addEventListener('load', () => { void register(); }, { once: true });
}

async function register(): Promise<void> {
  try {
    const registration = await navigator.serviceWorker.register(SERVICE_WORKER_URL, {
      scope: '/',
    });

    bindRegistration(registration);
    // The client UI may have become ready before this registration existed.
    registration.installing?.addEventListener('statechange', () => { void postDeferredPrecache(registration); });
    void postDeferredPrecache(registration);
    controllingCacheVersion = await getControllingServiceWorkerVersion();
    void checkRemoteAssetVersion(registration);
  } catch (error) {
    console.warn('[pwa] Service worker registration failed', error);
    void checkRemoteAssetVersion();
  }
}

function bindRegistration(registration: ServiceWorkerRegistration): void {
  activeRegistration = registration;
  if (registration.waiting) {
    void notifyUpdateReady(registration.waiting);
  }

  registration.addEventListener('updatefound', () => {
    const installing = registration.installing;
    if (!installing) return;

    installing.addEventListener('statechange', () => {
      if (installing.state === 'installed' && navigator.serviceWorker.controller) {
        void notifyUpdateReady(installing);
      }
      if (installing.state === 'installed') void postDeferredPrecache(registration);
    });
  });

  navigator.serviceWorker.addEventListener('message', (event) => {
    const data = event.data as { type?: string; version?: unknown } | undefined;
    if (data?.type === 'RA2WEB_SW_UPDATE_READY') {
      void notifyUpdateReady(registration.waiting ?? registration.installing ?? undefined, readVersion(data.version));
    }
    if (data?.type === 'RA2WEB_RUNTIME_VERSION_MISMATCH') {
      showRuntimeBuildMismatch((event.data as { actual?: string }).actual);
    }
  });
}

function showRuntimeBuildMismatch(actual?: string): void {
  const version = pendingUpdate?.version || readVersion(actual) || getCurrentAssetVersion();
  pendingUpdate = { version, recovery: true };
  window.__ra2webPwaUpdate = { version, apply() { void applyPendingPwaUpdate(); } };
  presentPendingUpdate();
}

let reloadingForController = false;

function bindControllerReload(): void {
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    void getControllingServiceWorkerVersion().then(version => { controllingCacheVersion = version; });
    if (!applyingUpdate || reloadingForController) return;
    if (updateBlocked) {
      applyingUpdate = false;
      sessionStorage.removeItem(GENERATION_APPLY_KEY);
      return;
    }
    reloadingForController = true;
    window.location.reload();
  });
}

function scheduleUpdateChecks(): void {
  window.setInterval(() => {
    if (document.visibilityState === 'visible') {
      void checkForServiceWorkerUpdate(activeRegistration);
    }
  }, UPDATE_CHECK_INTERVAL_MS);

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      void checkForServiceWorkerUpdate(activeRegistration);
    }
  });
}

async function checkForServiceWorkerUpdate(registration?: ServiceWorkerRegistration): Promise<void> {
  // Metadata detection must not wait for a slow or failed SW installation.
  await Promise.all([
    checkRemoteAssetVersion(registration),
    registration?.update().catch(error => {
      console.warn('[pwa] Service worker update check failed', error);
    }),
  ]);
}

type PublishedAssetVersion = {
  assetVersion?: string;
  appVersion?: string;
};

async function checkRemoteAssetVersion(registration?: ServiceWorkerRegistration): Promise<void> {
  const sequence = ++versionCheckSequence;
  try {
    const response = await fetch('version.json', { cache: 'no-store' });
    if (!response.ok) return;
    const payload = (await response.json()) as PublishedAssetVersion | null;
    if (sequence !== versionCheckSequence) return;
    const remoteVersion = readVersion(payload?.assetVersion);
    if (!remoteVersion || remoteVersion === getCurrentAssetVersion()) return;
    // A verified new build also needs a prompt if SW installation is unavailable.
    await notifyUpdateReady(registration?.waiting ?? undefined, remoteVersion, payload!);
  } catch (error) {
    console.warn('[pwa] version.json check failed', error);
  }
}

async function notifyUpdateReady(worker?: ServiceWorker, version?: string, published?: PublishedAssetVersion): Promise<void> {
  if (!published) {
    const sequence = ++versionCheckSequence;
    try {
      const response = await fetch('version.json', { cache: 'no-store' });
      if (response.ok) published = (await response.json()) as PublishedAssetVersion;
    } catch (error) {
      console.warn('[pwa] Update notification version check failed', error);
    }
    if (sequence !== versionCheckSequence) return;
  }
  const publishedVersion = readVersion(published?.assetVersion);
  // The complete assetVersion includes the build number. appVersion alone
  // cannot establish whether a running page is current.
  const updateVersion = publishedVersion || readVersion(version);
  if (!updateVersion || updateVersion === getCurrentAssetVersion()) return;
  // A late message from an older installation cannot label that worker as the
  // newly published build. Applying will resolve the current waiting worker.
  if (publishedVersion && version && publishedVersion !== version) worker = undefined;
  pendingUpdate = { version: updateVersion, worker, recovery: pendingUpdate?.recovery };

  window.__ra2webPwaUpdate = {
    version: updateVersion,
    apply() { void applyPendingPwaUpdate(); },
  };

  if (!announcedVersions.has(updateVersion)) {
    announcedVersions.add(updateVersion);
    window.dispatchEvent(
      new CustomEvent('ra2web:pwa-update-ready', { detail: { version: updateVersion } }),
    );
    console.info(`[pwa] Update ready: ${updateVersion}`);
  }

  presentPendingUpdate();
}

function clearMatchUpdateNoticeTimer(): void {
  if (matchUpdateNoticeTimer === undefined) return;
  window.clearTimeout(matchUpdateNoticeTimer);
  matchUpdateNoticeTimer = undefined;
}

function presentPendingUpdate(): void {
  if (!pendingUpdate) return;
  const displayVersion = pendingUpdate.version;
  if (!updateBlocked) {
    clearMatchUpdateNoticeTimer();
    showUpdatePrompt(displayVersion, 'required');
    if (pendingUpdate.recovery) showUpdateStatus('客户端文件已更新，请重新加载后继续');
    return;
  }
  const notificationKey = pendingUpdate.version;
  if (matchNotifiedVersions.has(notificationKey)) {
    if (updatePromptMode === 'required') hideUpdatePrompt();
    return;
  }
  matchNotifiedVersions.add(notificationKey);
  clearMatchUpdateNoticeTimer();
  showUpdatePrompt(displayVersion, 'match');
  matchUpdateNoticeTimer = window.setTimeout(() => {
    matchUpdateNoticeTimer = undefined;
    if (updatePromptMode === 'match') hideUpdatePrompt();
  }, MATCH_UPDATE_NOTICE_MS);
}

export function getCurrentAssetVersion(): string {
  return typeof __RA2WEB_ASSET_VERSION__ === 'string' && __RA2WEB_ASSET_VERSION__
    ? __RA2WEB_ASSET_VERSION__
    : 'dev';
}

export async function applyPendingPwaUpdate(worker?: ServiceWorker): Promise<void> {
  if (updateBlocked) {
    showUpdateStatus('请结束当前对局后再更新');
    return;
  }
  if (applyingUpdate || preparingUpdate) return;
  if (!navigator.onLine) {
    showUpdateStatus('联网后可更新');
    return;
  }
  preparingUpdate = true;
  try {
    if (!('serviceWorker' in navigator)) {
      window.location.reload();
      return;
    }
    try {
      const registration = await navigator.serviceWorker.getRegistration();
      if (!worker && registration) {
        await registration.update();
        worker = registration.waiting ?? undefined;
      }
    } catch (error) {
      console.warn('[pwa] Could not prepare update', error);
      showUpdateStatus('更新检查失败，请联网后重试');
      return;
    }
    // State can change while the registration/update request is in flight.
    if (updateBlocked) {
      showUpdateStatus('请结束当前对局后再更新');
      return;
    }
    if (worker?.state === 'activated' || worker?.state === 'redundant') worker = undefined;
    if (!worker) {
      // A first visit or an already activated update has no waiting worker.
      sessionStorage.setItem(GENERATION_APPLY_KEY, '1');
      window.location.reload();
      return;
    }
    applyingUpdate = true;
    sessionStorage.setItem(GENERATION_APPLY_KEY, '1');
    const applied = await new Promise<boolean>(resolve => {
      const channel = new MessageChannel();
      const timer = window.setTimeout(() => { channel.port1.close(); resolve(false); }, 5000);
      channel.port1.onmessage = event => {
        window.clearTimeout(timer);
        channel.port1.close();
        resolve(event.data?.type === 'RA2WEB_UPDATE_RESULT' && event.data.applied === true);
      };
      try {
        worker!.postMessage({ type: 'RA2WEB_SKIP_WAITING' }, [channel.port2]);
      } catch (error) {
        window.clearTimeout(timer);
        channel.port1.close();
        console.warn('[pwa] Could not activate waiting worker', error);
        resolve(false);
      }
    });
    if (!applied || updateBlocked) {
      applyingUpdate = false;
      sessionStorage.removeItem(GENERATION_APPLY_KEY);
      showUpdateStatus(updateBlocked ? '请结束当前对局后再更新' : '请结束其他页面中的对局，或关闭闲置页面后再更新');
    }
  } finally {
    preparingUpdate = false;
  }
}

function showUpdateStatus(text: string): void {
  const status = updatePromptEl?.querySelector('[data-ra2web-pwa-status]');
  if (status) status.textContent = text;
  else console.info('[pwa] ' + text);
}

export function consumeGenerationApplyFlag(): boolean {
  const applied = sessionStorage.getItem(GENERATION_APPLY_KEY) === '1';
  if (applied) sessionStorage.removeItem(GENERATION_APPLY_KEY);
  return applied;
}

export function notifyGenerationBooted(): void {
  if (!('serviceWorker' in navigator)) return;
  void getControllingServiceWorkerInfo().then(info => {
    if ([1, 2, 3].includes(info?.cacheProtocol ?? 0)) navigator.serviceWorker.controller?.postMessage({ type: 'RA2WEB_GENERATION_BOOTED' });
  });
}

/**
 * Installation stores only what a page needs to start. Once the client is
 * usable, ask the worker of this release to store the remaining files (game
 * archive, overlay, optional modules) in the background. Safe to repeat: the
 * worker skips what it already holds and continues an interrupted run.
 */
export function requestDeferredPrecache(): void {
  if (isArchivedOldClientPath(window.location.pathname)) return;
  deferredPrecacheRequested = true;
  void postDeferredPrecache(activeRegistration);
}

async function postDeferredPrecache(registration?: ServiceWorkerRegistration): Promise<void> {
  if (!deferredPrecacheRequested || !('serviceWorker' in navigator)) return;
  try {
    registration ??= await navigator.serviceWorker.getRegistration();
    const version = getCurrentAssetVersion();
    for (const worker of new Set([registration?.active, registration?.waiting, registration?.installing])) {
      if (!worker || worker.state === 'redundant') continue;
      const channel = new MessageChannel();
      channel.port1.onmessage = (event) => {
        channel.port1.close();
        if (event.data?.type !== 'RA2WEB_PRECACHE_RESULT') return;
        if (!event.data.complete) console.warn('[pwa] Background caching paused', event.data.error);
        window.dispatchEvent(new CustomEvent('ra2web:precache-result', { detail: event.data }));
      };
      worker.postMessage({ type: 'RA2WEB_PRECACHE_DEFERRED', version }, [channel.port2]);
    }
  } catch (error) {
    console.warn('[pwa] Could not request background caching', error);
  }
}

export async function getControllingServiceWorkerVersion(): Promise<string | undefined> {
  return (await getControllingServiceWorkerInfo())?.version;
}

export function getControllingServiceWorkerInfo(): Promise<{ version: string; cacheProtocol?: number } | undefined> {
  const controller = navigator.serviceWorker.controller;
  if (!controller) return Promise.resolve(undefined);
  return new Promise(resolve => {
    const channel = new MessageChannel();
    const timer = window.setTimeout(() => { channel.port1.close(); resolve(undefined); }, 2000);
    channel.port1.onmessage = event => {
      window.clearTimeout(timer);
      channel.port1.close();
      const data = event.data;
      resolve(typeof data?.version === 'string' && data.version ? data : undefined);
    };
    controller.postMessage({ type: 'RA2WEB_GET_VERSION' }, [channel.port2]);
  });
}

function readVersion(version: unknown): string | undefined {
  return typeof version === 'string' && version ? version : undefined;
}

function hideUpdatePrompt(): void {
  updatePromptLayerEl?.remove();
  updatePromptLayerEl = undefined;
  updatePromptEl = undefined;
  updatePromptMode = undefined;
}

function showUpdatePrompt(version: string, mode: 'match' | 'required'): void {
  if (updatePromptEl && updatePromptMode === mode) {
    const versionEl = updatePromptEl.querySelector('[data-ra2web-pwa-version]');
    if (versionEl) versionEl.textContent = version;
    return;
  }

  hideUpdatePrompt();
  const layer = document.createElement('div');
  layer.className = 'ra2web-pwa-update-layer';
  layer.setAttribute('data-ra2web-pwa-mode', mode);
  const container = document.createElement('div');
  container.className = 'ra2web-pwa-update';
  container.setAttribute('role', mode === 'required' ? 'dialog' : 'status');
  container.setAttribute('aria-label', '客户端更新');
  if (mode === 'required') container.setAttribute('aria-modal', 'true');
  else container.setAttribute('aria-live', 'polite');
  container.innerHTML = [
    `<span data-ra2web-pwa-status>${mode === 'match' ? '发现新版本，本局结束后更新' : '发现新版本，请更新后继续'}</span>`,
    '<code data-ra2web-pwa-version></code>',
    ...(mode === 'required' ? ['<button type="button" data-ra2web-pwa-apply>更新</button>'] : []),
  ].join('');

  const versionEl = container.querySelector('[data-ra2web-pwa-version]');
  if (versionEl) versionEl.textContent = version;

  const applyButton = container.querySelector<HTMLButtonElement>('[data-ra2web-pwa-apply]');
  applyButton?.addEventListener('click', () => {
    window.__ra2webPwaUpdate?.apply();
  });
  if (mode === 'required') {
    layer.addEventListener('keydown', event => {
      if (event.key === 'Tab' || event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        applyButton?.focus();
      }
    });
  }

  ensureUpdatePromptStyle();
  layer.appendChild(container);
  document.body.appendChild(layer);
  updatePromptLayerEl = layer;
  updatePromptEl = container;
  updatePromptMode = mode;
  if (mode === 'required') applyButton?.focus();
}

function ensureUpdatePromptStyle(): void {
  if (document.getElementById('ra2web-pwa-update-style')) return;

  const style = document.createElement('style');
  style.id = 'ra2web-pwa-update-style';
  style.textContent = `
.ra2web-pwa-update-layer {
  position: fixed;
  inset: 0;
  z-index: 2147483647;
}
.ra2web-pwa-update-layer[data-ra2web-pwa-mode="match"] {
  pointer-events: none;
}
.ra2web-pwa-update-layer[data-ra2web-pwa-mode="required"] {
  align-items: center;
  background: rgba(0, 0, 0, 0.65);
  display: flex;
  justify-content: center;
}
.ra2web-pwa-update {
  align-items: center;
  background: rgba(4, 4, 4, 0.94);
  border: 1px solid #f0d820;
  box-shadow: 0 0 12px rgba(0, 0, 0, 0.7);
  color: #f8f020;
  display: flex;
  font: 700 14px/1.2 Arial, sans-serif;
  gap: 10px;
  left: 50%;
  max-width: calc(100vw - 24px);
  padding: 8px 10px;
  position: fixed;
  top: max(10px, env(safe-area-inset-top));
  transform: translateX(-50%);
}
.ra2web-pwa-update-layer[data-ra2web-pwa-mode="required"] .ra2web-pwa-update {
  flex-direction: column;
  gap: 16px;
  left: auto;
  max-width: min(420px, calc(100vw - 48px));
  padding: 24px;
  position: relative;
  text-align: center;
  top: auto;
  transform: none;
}
.ra2web-pwa-update code {
  color: #9fe8ff;
  font: 700 12px/1.2 monospace;
  max-width: 30vw;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.ra2web-pwa-update button {
  background: #b30000;
  border: 1px solid #ff5038;
  color: #fff020;
  cursor: pointer;
  font: 700 14px/1 Arial, sans-serif;
  min-height: 28px;
  padding: 4px 8px;
}
`;
  document.head.appendChild(style);
}
