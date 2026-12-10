const config = __RA2WEB_SW_CONFIG__;
const RA2WEB_SW_VERSION = config.version;
const RA2WEB_APP_CACHE = 'ra2web-app-' + RA2WEB_SW_VERSION;
const RA2WEB_GAMERES_CACHE = 'ra2web-gameres-' + RA2WEB_SW_VERSION;
const sensitive = new Set(config.updateSensitivePaths);
const runtimeManifestKey = '/__ra2web_runtime_manifest__';
// Installation waits only for what a page needs to start. Everything else is
// stored after the client UI is ready, one file at a time.
const corePrecache = config.precacheCore || config.precache;
const deferredPrecache = config.precacheDeferred || [];
const RETRY_DELAYS_MS = [300, 1000];
const DOWNLOAD_IDLE_TIMEOUT_MS = Number.isFinite(config.downloadIdleTimeoutMs) && config.downloadIdleTimeoutMs > 0
  ? config.downloadIdleTimeoutMs : 30000;
const monitoredCacheableResponses = new WeakSet();
let deferredPrecacheRun;

const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
const pathOf = url => new URL(url, self.location.origin).pathname;
const isTransientStatus = status => status === 408 || status === 429 || status >= 500;
const isAborted = error => error?.name === 'AbortError';
const externalAbortError = signal => isAborted(signal?.reason) ? signal.reason : new DOMException('Request aborted', 'AbortError');

async function matchesIntegrity(bytes, integrity) {
  // The build manifest uses one SHA-384 digest. Reject unknown metadata rather
  // than silently removing a verification requirement from an executable.
  if (!/^sha384-[A-Za-z0-9+/]{64}$/.test(integrity)) throw new TypeError('Unsupported runtime integrity metadata');
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-384', bytes));
  let binary = '';
  for (const byte of digest) binary += String.fromCharCode(byte);
  return 'sha384-' + btoa(binary) === integrity;
}

// One activity clock covers pending headers and readable response bytes. It is
// updated only by nonempty chunks; a timer is not allocated for every chunk.
// This adds no retry layer: the existing callers keep their own retry policy.
async function fetchWithDownloadIdleTimeout(input, init) {
  const request = new Request(input, init);
  if (request.method !== 'GET') return fetch(request);
  if (request.signal?.aborted) throw externalAbortError(request.signal);
  const integrity = request.integrity;
  if (integrity && !/^sha384-[A-Za-z0-9+/]{64}$/.test(integrity)) throw new TypeError('Unsupported runtime integrity metadata');
  // Native SRI can keep fetch pending until the whole body is verified. Observe
  // the transport without SRI, then verify those exact bytes before exposing
  // any response to a caller. Page/module integrity attributes remain intact.
  const networkRequest = integrity ? new Request(request, { integrity: '' }) : request;
  const abort = new AbortController();
  const now = () => typeof performance === 'undefined' ? Date.now() : performance.now();
  let lastActivity = now(), timer, reader, streamController, finished = false, downloadFailure;
  let rejectDownload;
  const failed = new Promise((_, reject) => { rejectDownload = reject; });
  const finish = () => {
    if (finished) return;
    finished = true;
    clearTimeout(timer);
    request.signal?.removeEventListener('abort', onAbort);
  };
  const fail = error => {
    if (finished) return;
    finish();
    downloadFailure = error;
    rejectDownload(error);
    abort.abort(error);
    try { streamController?.error(error); } catch (_) {}
    // Cancellation may wait for another tee reader. The failure itself must
    // settle now, so a stalled deferred queue can be resumed by the next page.
    try { void reader?.cancel(error).catch(() => {}); } catch (_) {}
  };
  const onAbort = () => fail(externalAbortError(request.signal));
  const check = () => {
    const remaining = DOWNLOAD_IDLE_TIMEOUT_MS - (now() - lastActivity);
    if (remaining > 0) timer = setTimeout(check, remaining);
    else {
      const error = new Error('Download made no progress for ' + DOWNLOAD_IDLE_TIMEOUT_MS + 'ms');
      error.name = 'DownloadIdleTimeoutError';
      fail(error);
    }
  };
  timer = setTimeout(check, DOWNLOAD_IDLE_TIMEOUT_MS);
  request.signal?.addEventListener('abort', onAbort, { once: true });
  if (request.signal?.aborted) onAbort();
  try {
    const received = await Promise.race([fetch(networkRequest, { signal: abort.signal }), failed]);
    let observed = received;
    const cacheable = received.ok && (received.type === 'basic' || received.type === 'cors');
    const wrap = body => {
      const response = new Response(body, { status: received.status, statusText: received.statusText, headers: received.headers });
      if (cacheable) monitoredCacheableResponses.add(response);
      return response;
    };
    if (typeof received.body?.getReader === 'function') {
      reader = received.body.getReader();
      observed = wrap(new ReadableStream({
        start(controller) { streamController = controller; },
        async pull(controller) {
          try {
            const chunk = await reader.read();
            if (chunk.done) { finish(); controller.close(); }
            else {
              if (chunk.value.byteLength) lastActivity = now();
              controller.enqueue(chunk.value);
            }
          } catch (error) {
            finish();
            try { controller.error(error); } catch (_) {}
          }
        },
        cancel(reason) { finish(); abort.abort(reason); return reader.cancel(reason); },
      }));
    } else {
      // Older WebKit can expose only arrayBuffer(). After headers there are no
      // observable byte arrivals, so do not invent a whole-file idle deadline.
      clearTimeout(timer);
    }
    if (!integrity) return observed;
    const bytes = await Promise.race([observed.arrayBuffer(), failed]);
    finish();
    if (!await matchesIntegrity(bytes, integrity)) throw new TypeError('Runtime integrity mismatch');
    return wrap(bytes);
  } catch (error) {
    finish();
    throw downloadFailure || error;
  }
}

function discardResponse(response) {
  // A discarded HTTP error body may never finish. Cancel it before retrying,
  // releasing its activity timer without waiting on a remote stream's cancel.
  try { void response?.body?.cancel().catch(() => {}); } catch (_) {}
}

// One request repeated after a transport failure or a transient status. The
// last response or the last error is passed on unchanged.
async function fetchRetrying(send) {
  for (let attempt = 0; ; attempt++) {
    let response, failure;
    try { response = await send(); } catch (error) { if (isAborted(error)) throw error; failure = error; }
    if (response && !isTransientStatus(response.status)) return response;
    if (attempt >= RETRY_DELAYS_MS.length) {
      if (response) return response;
      throw failure;
    }
    discardResponse(response);
    await delay(RETRY_DELAYS_MS[attempt]);
  }
}

async function sha256Hex(buffer) {
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', buffer));
  let text = '';
  for (const byte of hash) text += byte.toString(16).padStart(2, '0');
  return text;
}

// Content-addressed resources carry their SHA-256 as the version. Only bytes
// matching that address may enter a cache that later releases reuse.
function contentVersion(url) {
  const version = config.resourceVersions?.[pathOf(url)];
  return version && new URL(url, self.location.origin).searchParams.get('v') === version ? version : undefined;
}

async function matchesContent(response, version) {
  return await sha256Hex(await response.clone().arrayBuffer()) === version;
}

async function matchingCachedContent(cache, request, version) {
  const response = await cache.match(request);
  if (!response || !version) return response;
  // Older controllers cached any ?v= URL without checking its body. A content
  // address alone therefore does not make a retained entry trustworthy.
  try {
    if (await matchesContent(response, version)) return response;
  } catch (_) {}
  // Evict only the rejected URL; other entries may still serve an old client.
  try { await cache.delete(request); } catch (_) {}
}

// Stores one precache entry. An entry already present is kept, so an
// interrupted installation continues where it stopped. Returns whether bytes
// were written.
async function precacheOne(cache, url) {
  const path = pathOf(url);
  const integrity = config.assetIntegrity[path];
  const content = contentVersion(url);
  const key = new Request(url);
  if (await matchingCachedContent(cache, key, content)) return false;
  const reusable = config.runtimeVersions?.[path] || content;
  let response = reusable ? await retainedDependency(key, content) : undefined;
  if (!response) {
    // Verified bytes may first be taken from the HTTP cache, which usually
    // already holds what the page just loaded. Unverified requests, and every
    // further attempt after a failed verification, bypass it.
    let fresh = !(integrity || content);
    response = await fetchRetrying(async () => {
      const init = { ...(integrity ? { integrity } : {}), ...(fresh ? { cache: 'reload' } : {}) };
      fresh = true;
      const received = await fetchWithDownloadIdleTimeout(new Request(url, init));
      if (content && received.ok && !await matchesContent(received, content)) throw new Error('Precache content mismatch: ' + url);
      // A verified request settles only after its whole body. Receive the
      // body of the others here as well, so that a transfer that breaks after
      // the headers is repeated instead of failing the later cache write.
      if (!integrity && !content && received.ok) await received.clone().arrayBuffer();
      return received;
    });
    if (!response?.ok || !isCacheable(response)) {
      discardResponse(response);
      throw new Error('Precache failed: ' + url + (response ? ' (HTTP ' + response.status + ')' : ''));
    }
  }
  await cache.put(key, response.clone());
  return true;
}

self.addEventListener('install', event => {
  event.waitUntil(caches.open(RA2WEB_APP_CACHE).then(async cache => {
    const results = await Promise.allSettled(corePrecache.map(url => precacheOne(cache, url)));
    const failed = results.find(result => result.status === 'rejected');
    // Entries stored so far stay; the next installation attempt resumes.
    if (failed) throw failed.reason;
    await cache.put(runtimeManifestKey, new Response(JSON.stringify({ version: RA2WEB_SW_VERSION, integrity: config.assetIntegrity, runtimeVersions: config.runtimeVersions })));
  }));
});

function runDeferredPrecache() {
  if (!deferredPrecacheRun) {
    deferredPrecacheRun = (async () => {
      let stored = 0;
      try {
        const cache = await caches.open(RA2WEB_APP_CACHE);
        // Sequential: background caching must not compete with the game's own
        // resource downloads for connections.
        for (const url of deferredPrecache) if (await precacheOne(cache, url)) stored++;
        return { complete: true, stored, total: deferredPrecache.length };
      } catch (error) {
        // Stop at the first failure; the next ready page continues from here.
        return { complete: false, stored, total: deferredPrecache.length, error: String(error?.message || error) };
      }
    })().finally(() => { deferredPrecacheRun = undefined; });
  }
  return deferredPrecacheRun;
}

self.addEventListener('activate', event => {
  event.waitUntil(notifyClients({ type: 'RA2WEB_SW_UPDATE_READY', version: RA2WEB_SW_VERSION }));
});

self.addEventListener('message', event => {
  if (event.data?.type === 'RA2WEB_GET_VERSION') {
    event.ports[0]?.postMessage({ type: 'RA2WEB_SW_VERSION', version: RA2WEB_SW_VERSION, cacheProtocol: 3 });
  } else if (event.data?.type === 'RA2WEB_SKIP_WAITING') {
    event.waitUntil(applyWhenClientsAreReady(event));
  } else if (event.data?.type === 'RA2WEB_GENERATION_BOOTED') {
    event.waitUntil(cleanupOldCaches());
  } else if (event.data?.type === 'RA2WEB_PRECACHE_DEFERRED') {
    // A page only asks the worker of its own release: another release's files
    // may no longer exist on the site.
    if (event.data.version !== RA2WEB_SW_VERSION) return;
    event.waitUntil(runDeferredPrecache().then(result => {
      event.ports[0]?.postMessage({ type: 'RA2WEB_PRECACHE_RESULT', version: RA2WEB_SW_VERSION, ...result });
    }));
  }
});

async function clientStates() {
  const clients = (await self.clients.matchAll({ includeUncontrolled: true, type: 'window' }))
    .filter(client => !new URL(client.url).pathname.startsWith('/old/'));
  return Promise.all(clients.map(client => new Promise(resolve => {
    const channel = new MessageChannel();
    const finish = state => { clearTimeout(timer); channel.port1.close(); resolve(state); };
    const timer = setTimeout(() => finish(null), 2000);
    channel.port1.onmessage = event => {
      const data = event.data;
      finish(data?.type === 'RA2WEB_CLIENT_STATE' && typeof data.assetVersion === 'string' ? data : null);
    };
    client.postMessage({ type: 'RA2WEB_QUERY_CLIENT_STATE' }, [channel.port2]);
  })));
}

async function applyWhenClientsAreReady(event) {
  const states = await clientStates();
  const applied = states.every(state => state && state.safeToUpdate === true);
  if (applied) await self.skipWaiting();
  event.ports[0]?.postMessage({ type: 'RA2WEB_UPDATE_RESULT', applied });
}

async function cleanupOldCaches() {
  const states = await clientStates();
  // An unresponsive or legacy client may still own a running match. Its cache
  // is not disposable merely because a newer page has finished loading.
  if (states.some(state => !state || !state.cacheVersion)) return;
  const inUse = new Set([RA2WEB_SW_VERSION]);
  for (const state of states) {
    inUse.add(state.assetVersion);
    inUse.add(state.cacheVersion);
  }
  const keys = await caches.keys();
  await Promise.all(keys.filter(key => {
    const match = /^ra2web-(?:app|gameres)-(.+)$/.exec(key);
    return match && !inUse.has(match[1]);
  }).map(key => caches.delete(key)));
}

async function notifyClients(message) {
  for (const client of await self.clients.matchAll({ includeUncontrolled: true, type: 'window' })) client.postMessage(message);
}

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || url.pathname.startsWith('/old/')) return;
  if (request.mode === 'navigate') {
    event.respondWith(networkFirst(event, request, RA2WEB_APP_CACHE));
  } else if (url.pathname === '/version.json') {
    // A cached manifest cannot establish that a new navigation is current.
    event.respondWith(fetchWithDownloadIdleTimeout(new Request(request, { cache: 'no-store' })));
  } else if (url.pathname.startsWith('/res/overlay/') || url.pathname.startsWith('/res/locale/') || sensitive.has(url.pathname)) {
    event.respondWith(networkFirst(event, request, RA2WEB_APP_CACHE));
  } else if (url.pathname.startsWith('/js/') && /\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9]+$/.test(url.pathname)) {
    // Keep serving already-open fingerprinted clients during this migration.
    event.respondWith(cacheFirst(event, request, RA2WEB_APP_CACHE, true));
  } else if (url.pathname.startsWith('/js/')) {
    event.respondWith(versionedRuntime(event, url));
  } else if (config.resourceVersions?.[url.pathname] && /^[a-f0-9]{64}$/.test(url.searchParams.get('v') || '')) {
    event.respondWith(contentResource(event, url));
  } else if (config.gameResourcePrefixes.some(prefix => url.pathname.startsWith(prefix)) && isVersionedResource(url)) {
    event.respondWith(cacheFirst(event, request, RA2WEB_GAMERES_CACHE));
  } else if (url.pathname.startsWith('/res/fonts/') || isVersionedResource(url)) {
    event.respondWith(cacheFirst(event, request, RA2WEB_APP_CACHE));
  }
});

// The page receives its response as soon as the network delivers it. Writing
// the copy must neither delay that response nor fail it (quota, eviction, an
// interrupted body): a cache is an optimisation of later requests only.
function storeLater(event, cacheName, request, response, verify) {
  if (!isCacheable(response)) return;
  const copy = response.clone();
  event.waitUntil((async () => {
    if (verify && !await verify(copy)) return;
    await (await caches.open(cacheName)).put(request, copy);
  })().catch(() => {}));
}

async function networkFirst(event, request, cacheName) {
  const cache = await caches.open(cacheName);
  try {
    const response = await fetchWithDownloadIdleTimeout(new Request(request, { cache: 'no-cache' }));
    storeLater(event, cacheName, request, response);
    return response;
  } catch (error) {
    if (isAborted(error)) throw error;
    const cached = await cache.match(request);
    if (cached) return cached;
    if (request.mode === 'navigate') {
      const index = await cache.match('/index.html');
      if (index) return index;
    }
    throw error;
  }
}

async function versionedRuntime(event, url) {
  const version = url.searchParams.get('v');
  if (!version) {
    const integrity = config.assetIntegrity[url.pathname];
    if (!integrity) return new Response('Runtime request requires a build version', { status: 409 });
    return fetchWithDownloadIdleTimeout(new Request(event.request, { cache: 'no-cache', integrity }));
  }
  if (url.pathname === '/js/vendor.js' && /^[a-f0-9]{64}$/.test(version)) return dependencyRuntime(event, url, version);
  const cache = await caches.open('ra2web-app-' + version);
  const cached = await cache.match(event.request);
  if (cached) return cached;
  let integrity;
  if (version === RA2WEB_SW_VERSION) {
    integrity = config.assetIntegrity[url.pathname];
  } else {
    const saved = await cache.match(runtimeManifestKey);
    if (saved) {
      const manifest = await saved.json();
      if (manifest.version === version) integrity = manifest.integrity[url.pathname];
    } else {
      // A newer page may still be controlled by an older SW. Resolve the newer
      // manifest, never substitute the old controller's files or integrity map.
      const response = await fetchWithDownloadIdleTimeout('/version.json', { cache: 'no-store', signal: event.request.signal });
      if (!response.ok) return response;
      const manifest = await response.json();
      if (manifest.assetVersion !== version) {
        if (event.clientId) {
          const client = await self.clients.get(event.clientId);
          client?.postMessage({ type: 'RA2WEB_RUNTIME_VERSION_MISMATCH', expected: version, actual: manifest.assetVersion });
        }
        return new Response('Client build changed; reload the page', { status: 409 });
      }
      integrity = manifest.files?.[url.pathname.slice(1)]?.integrity;
    }
  }
  if (!integrity) return new Response('Runtime file is not part of the requested build', { status: 404 });
  const response = await fetchVerifiedRuntime(event, integrity, version);
  storeLater(event, 'ra2web-app-' + version, event.request, response);
  return response;
}

async function fetchVerifiedRuntime(event, integrity, expected) {
  const send = () => fetchWithDownloadIdleTimeout(new Request(event.request, { cache: 'no-cache', integrity }));
  let failure;
  try {
    return await send();
  } catch (error) {
    if (isAborted(error)) throw error;
    failure = error;
  }
  // An evicted old runtime may now resolve to new bytes at its fixed path.
  // SRI must still reject it. Only a fresh manifest can classify the failure
  // as an update rather than an ordinary network/worker error.
  let replaced = false;
  try {
    const response = await fetchWithDownloadIdleTimeout('/version.json', { cache: 'no-store', signal: event.request.signal });
    if (response.ok) {
      const manifest = await response.json();
      const path = new URL(event.request.url).pathname.slice(1);
      const actualRuntime = manifest.runtimeVersions?.[path] || manifest.assetVersion;
      if (typeof actualRuntime === 'string' && actualRuntime !== expected &&
          typeof manifest.assetVersion === 'string' && manifest.assetVersion) {
        replaced = true;
        if (event.clientId) {
          const client = await self.clients.get(event.clientId);
          client?.postMessage({ type: 'RA2WEB_RUNTIME_VERSION_MISMATCH', expected, actual: manifest.assetVersion });
        }
      }
    }
  } catch (error) {
    if (isAborted(error)) throw error;
    // Keep the original integrity/network error; offline is not update proof.
  }
  // The published files belong to another build: the same request cannot
  // succeed. Otherwise the failure may be a dropped connection, so ask again.
  if (!replaced) {
    for (const ms of RETRY_DELAYS_MS) {
      await delay(ms);
      try {
        return await send();
      } catch (error) {
        if (isAborted(error)) throw error;
        failure = error;
      }
    }
  }
  throw failure;
}

// werhdexp.mix?v=<sha256>. The exact URL is reused across releases, like the
// vendor bundle. The page streams the network response immediately and checks
// the digest itself; the cache only accepts a copy that matches its address.
async function contentResource(event, url) {
  const version = url.searchParams.get('v');
  const cached = await retainedDependency(event.request, version);
  if (cached) return cached;
  const response = await fetchWithDownloadIdleTimeout(event.request);
  if (config.resourceVersions[url.pathname] === version) {
    storeLater(event, RA2WEB_APP_CACHE, event.request, response, copy => matchesContent(copy, version));
  }
  return response;
}

async function retainedDependency(request, content) {
  // Exact URL includes the dependency content version. Reuse across app
  // generations so installation also avoids downloading unchanged libraries.
  for (const name of await caches.keys()) {
    if (!name.startsWith('ra2web-app-')) continue;
    const response = await matchingCachedContent(await caches.open(name), request, content);
    if (response) return response;
  }
}

async function dependencyRuntime(event, url, version) {
  const cached = await retainedDependency(event.request);
  if (cached) return cached;
  let integrity;
  if (config.runtimeVersions?.[url.pathname] === version) integrity = config.assetIntegrity[url.pathname];
  else {
    const response = await fetchWithDownloadIdleTimeout('/version.json', { cache: 'no-store', signal: event.request.signal });
    if (!response.ok) return response;
    const manifest = await response.json();
    if (manifest.runtimeVersions?.[url.pathname.slice(1)] !== version) {
      const client = event.clientId && await self.clients.get(event.clientId);
      client?.postMessage({ type: 'RA2WEB_RUNTIME_VERSION_MISMATCH', expected: version, actual: manifest.assetVersion });
      return new Response('Dependency changed; reload the page', { status: 409 });
    }
    integrity = manifest.files?.[url.pathname.slice(1)]?.integrity;
  }
  if (!integrity) return new Response('Dependency integrity is missing', { status: 404 });
  const response = await fetchVerifiedRuntime(event, integrity, version);
  storeLater(event, RA2WEB_APP_CACHE, event.request, response);
  return response;
}

async function cacheFirst(event, request, cacheName, includeRetainedRuntime = false) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request);
  if (cached) return cached;
  // Activation changes the controller of existing pages. Their fingerprinted
  // dependencies still belong to the retained cache of the build they loaded.
  if (includeRetainedRuntime) {
    for (const name of await caches.keys()) {
      if (name === cacheName || !name.startsWith('ra2web-app-')) continue;
      const previous = await (await caches.open(name)).match(request);
      if (previous) return previous;
    }
  }
  const integrity = config.assetIntegrity[new URL(request.url).pathname];
  const response = await fetchWithDownloadIdleTimeout(integrity ? new Request(request, { integrity }) : request);
  storeLater(event, cacheName, request, response);
  return response;
}

function isCacheable(response) {
  return response && response.ok && (response.type === 'basic' || response.type === 'cors' || monitoredCacheableResponses.has(response));
}

function isVersionedResource(url) {
  return url.searchParams.has('h') || url.searchParams.has('v');
}
