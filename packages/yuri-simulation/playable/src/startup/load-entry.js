(function () {
  var config = __RA2WEB_ENTRY_CONFIG__;
  var check = window.__ra2webStartupLoadCheck;
  var entry = document.getElementById('ra2web-module-entry');
  var appUrl = new URL(entry.getAttribute('src'), location.href).href;
  var appIntegrity = entry.getAttribute('integrity');
  var vendorUrl = new URL(config.vendorUrl, location.href).href;
  var files = [
    { name: 'vendor.js', url: vendorUrl, integrity: config.vendorIntegrity },
    { name: 'app.js', url: appUrl, integrity: appIntegrity }
  ];
  var RELOAD_KEY = 'ra2web-entry-reload';
  var HEAL_KEY = 'ra2web-entry-heal';
  var MAX_ATTEMPTS = 3;
  var BACKOFF_MS = [500, 1500];
  var allowReload = true;
  var reloading = false;

  function stored(key) {
    try { return sessionStorage.getItem(key); } catch (error) { return null; }
  }
  function store(key, value) {
    try {
      sessionStorage.setItem(key, value);
      return sessionStorage.getItem(key) === value;
    } catch (error) { return false; }
  }
  function forget(key) {
    try { sessionStorage.removeItem(key); } catch (error) {}
  }
  function observe(kind, message, url) {
    if (check && check.observe) check.observe(kind, message, url || '', 'client-recovery');
  }
  function beginDownload() {
    return check && check.beginDownload ? check.beginDownload() : function () {};
  }

  function start(nativeDownload) {
    var preload = document.createElement('link');
    preload.rel = 'modulepreload';
    preload.href = vendorUrl;
    preload.integrity = config.vendorIntegrity;
    preload.crossOrigin = 'anonymous';
    document.head.appendChild(preload);
    var script = document.createElement('script');
    script.type = 'module';
    script.src = entry.getAttribute('src');
    script.integrity = entry.getAttribute('integrity');
    script.crossOrigin = 'anonymous';
    // Normally the verified files are already warm. Only the browser-owned
    // fallback needs to signal a new native request.
    if (nativeDownload) script.onload = script.onerror = beginDownload();
    document.head.appendChild(script);
  }

  // The module graph failed although its files had just been received and
  // verified (or could not be prewarmed at all). Reload once; the marker stays
  // until a startup succeeds, so a persistent failure is shown, not looped.
  function recoverEntry() {
    if (reloading) return true;
    if (!allowReload || stored(RELOAD_KEY) || !store(RELOAD_KEY, config.assetVersion)) return false;
    reloading = true;
    location.reload();
    return true;
  }

  if (check && check.setEntryHooks) {
    check.setEntryHooks({
      recover: recoverEntry,
      ready: function () { forget(RELOAD_KEY); forget(HEAL_KEY); }
    });
  }
  if (stored(RELOAD_KEY)) observe('entry-reload', 'Startup continued after one automatic reload', appUrl);
  if (stored(HEAL_KEY) === config.assetVersion) {
    forget(HEAL_KEY);
    observe('stale-shell-recovered', 'Stale entry page replaced by published build ' + config.assetVersion, appUrl);
  }

  function controllerInfo() {
    var controller = navigator.serviceWorker && navigator.serviceWorker.controller;
    if (!controller || location.pathname.indexOf('/old/') === 0) return Promise.resolve(null);
    return new Promise(function (resolve) {
      var channel = new MessageChannel();
      var timer = setTimeout(function () { channel.port1.close(); resolve(null); }, 2000);
      channel.port1.onmessage = function (event) {
        clearTimeout(timer);
        channel.port1.close();
        resolve(event.data);
      };
      controller.postMessage({ type: 'RA2WEB_GET_VERSION' }, [channel.port2]);
    }).then(function (info) {
      if (check && check.setController) check.setController(info);
      return info;
    });
  }

  // Protocol 2 interprets every ?v as an app release. Seed only its exact
  // dependency cache through a release URL it understands, verifying SRI first.
  // This does not activate a worker or reload other tabs / ongoing matches.
  function prepareLegacyController(info) {
    if (!info || info.cacheProtocol !== 2) return;
    return caches.open('ra2web-app-' + config.vendorVersion).then(function (cache) {
      return cache.match(vendorUrl).then(function (cached) {
        if (cached) return;
        var compatibleUrl = new URL(vendorUrl);
        compatibleUrl.searchParams.set('v', config.assetVersion);
        // Native fetch SRI withholds the response until its whole body arrives.
        // Receive the plain stream instead, then store only manually verified
        // bytes. Native modulepreload/script SRI remains unchanged in start().
        return receive({ name: 'vendor.js', url: compatibleUrl.href, integrity: config.vendorIntegrity }, 'no-cache', function (response, buffer) {
          // Clear the alias URL so import.meta.url uses the canonical request.
          return cache.put(vendorUrl, new Response(buffer, {
            status: response.status, statusText: response.statusText, headers: response.headers
          }));
        }).then(function (outcome) {
          if (outcome.kind) throw new Error('Dependency migration failed: ' + outcome.kind + ': ' + outcome.message);
        });
      });
    });
  }

  function digestOf(buffer) {
    return crypto.subtle.digest('SHA-384', buffer).then(function (hash) {
      var bytes = new Uint8Array(hash);
      var text = '';
      for (var i = 0; i < bytes.length; i++) text += String.fromCharCode(bytes[i]);
      return 'sha384-' + btoa(text);
    });
  }

  function timeoutValue(value, fallback) {
    return typeof value === 'number' && isFinite(value) && value > 0 ? value : fallback;
  }

  // One timer checks the last real activity; receiving each chunk does not
  // allocate a timer. The consumer can stop the clock once the body is done.
  function watchedFetch(url, options, timeoutMs, consume) {
    return new Promise(function (resolve, reject) {
      var aborter = window.AbortController ? new AbortController() : null;
      var reader = null;
      var body = null;
      var finished = false;
      var lastActivity = Date.now();
      var timer = null;
      if (aborter) options.signal = aborter.signal;
      function ignore() {}
      function releaseReader() {
        if (reader && reader.releaseLock) {
          try { reader.releaseLock(); } catch (error) {}
        }
      }
      function stopClock() {
        clearTimeout(timer);
        timer = null;
      }
      function cancelBody(value) {
        try {
          var work = value && value.cancel && value.cancel();
          if (work && work.catch) work.catch(ignore);
        } catch (error) {}
      }
      function finish(error, value, rejected) {
        if (finished) return;
        finished = true;
        stopClock();
        releaseReader();
        if (rejected) reject(error);
        else resolve(value);
      }
      function expired() {
        if (finished) return;
        var remaining = timeoutMs - (Date.now() - lastActivity);
        if (remaining > 0) {
          timer = setTimeout(expired, remaining);
          return;
        }
        var error = new Error('Entry request stalled for ' + timeoutMs + 'ms');
        error.kind = 'stall';
        // Reject independently of cancel(): a broken transport may never settle
        // its read/cancel promise. Late callbacks cannot start another attempt.
        finished = true;
        stopClock();
        if (aborter) aborter.abort();
        cancelBody(reader || body);
        releaseReader();
        reject(error);
      }
      timer = setTimeout(expired, timeoutMs);
      Promise.resolve().then(function () {
        return fetch(url, options);
      }).then(function (response) {
        if (finished) {
          cancelBody(response.body);
          return;
        }
        body = response.body;
        return consume(response, {
          setReader: function (value) { reader = value; },
          progress: function (bytes) { if (bytes > 0) lastActivity = Date.now(); },
          stopClock: stopClock
        });
      }).then(function (value) { finish(null, value, false); }, function (error) { finish(error, undefined, true); });
    });
  }

  function readEntryBody(response, watch) {
    if (!response.body || typeof response.body.getReader !== 'function') {
      // Older WebKit exposes only a buffered body. Its progress is unknowable:
      // keep the previous arrayBuffer semantics, not a whole-file idle limit.
      watch.stopClock();
      return response.arrayBuffer();
    }
    var reader = response.body.getReader();
    var chunks = [];
    var length = 0;
    watch.setReader(reader);
    function next() {
      return reader.read().then(function (part) {
        if (part.done) {
          watch.stopClock();
          var bytes = new Uint8Array(length);
          var offset = 0;
          chunks.forEach(function (chunk) { bytes.set(chunk, offset); offset += chunk.byteLength; });
          return bytes.buffer;
        }
        if (part.value && part.value.byteLength > 0) {
          watch.progress(part.value.byteLength);
          chunks.push(part.value);
          length += part.value.byteLength;
        }
        return next();
      });
    }
    return next();
  }

  // Receive one entry file and compare it with the digest declared by this
  // page. A plain request is used (no `integrity` option), so a wrong body is
  // told apart from a failed transfer. The verified bytes stay in the HTTP or
  // service-worker cache, where the module loader finds them.
  function receive(file, cacheMode, onVerified) {
    var outcome = { name: file.name, url: file.url, integrity: file.integrity, kind: '', status: null, bytes: null, message: '' };
    var finishDownload = beginDownload();
    return watchedFetch(file.url, { cache: cacheMode, credentials: 'same-origin' }, timeoutValue(config.downloadIdleTimeoutMs, 30000), function (response, watch) {
      outcome.status = response.status;
      if (!response.ok) {
        finishDownload();
        outcome.kind = 'status';
        outcome.message = 'HTTP ' + response.status;
        return outcome;
      }
      var received;
      return readEntryBody(response, watch).then(function (buffer) {
        finishDownload();
        received = buffer;
        outcome.bytes = buffer.byteLength;
        return digestOf(buffer);
      }).then(function (actual) {
        if (actual !== file.integrity) {
          outcome.kind = 'digest';
          outcome.message = '摘要不符：收到 ' + outcome.bytes + ' 字节，与本页声明的文件不一致';
        } else if (onVerified) return Promise.resolve(onVerified(response, received)).then(function () { return outcome; });
        return outcome;
      });
    }).catch(function (error) {
      finishDownload();
      outcome.kind = error && error.kind === 'stall' ? 'stall' : outcome.status ? 'stream' : 'network';
      outcome.message = String((error && error.message) || error || 'request failed');
      return outcome;
    });
  }

  // Null when the manifest cannot be read: an unknown release proves nothing.
  function publishedVersion() {
    var versionUrl = new URL('../version.json', appUrl);
    versionUrl.searchParams.set('check', String(Date.now()));
    // Metadata is optional. Its total budget includes the JSON body, and an
    // unknown version keeps the existing entry retry/native-loader behavior.
    return watchedFetch(versionUrl.href, { cache: 'no-store' }, timeoutValue(config.versionProbeTimeoutMs, 5000), function (response) {
      return response.ok ? response.json() : null;
    }).then(function (manifest) {
      return manifest && typeof manifest.assetVersion === 'string' && manifest.assetVersion ? manifest.assetVersion : null;
    }).catch(function () { return null; });
  }

  function sleep(ms) {
    return new Promise(function (resolve) { setTimeout(resolve, Math.round(ms * (0.8 + Math.random() * 0.4))); });
  }

  function prewarm() {
    var pending = files.slice();
    var reloadMode = {};
    var failures = [];
    var attempt = 0;
    function round() {
      attempt++;
      return Promise.all(pending.map(function (file) {
        return receive(file, reloadMode[file.url] ? 'reload' : 'default');
      })).then(function (outcomes) {
        var failed = outcomes.filter(function (outcome) { return outcome.kind; });
        if (!failed.length) return { ok: true, failures: failures };
        failed.forEach(function (outcome) {
          failures.push({ attempt: attempt, name: outcome.name, kind: outcome.kind, status: outcome.status, bytes: outcome.bytes, message: outcome.message });
        });
        return publishedVersion().then(function (published) {
          if (published && published !== config.assetVersion) {
            // This page belongs to a replaced release: its files are gone.
            var page = new URL(location.href);
            if (page.searchParams.get('clientBuild') === published) {
              return { ok: false, stale: true, outcome: failed[0], failures: failures };
            }
            store(HEAL_KEY, published);
            page.searchParams.set('clientBuild', published);
            location.replace(page.href);
            return new Promise(function () {});
          }
          // The release is confirmed current and a cache-bypassing request
          // still returned other bytes: repeating it cannot help.
          var conclusive = failed.filter(function (outcome) {
            return outcome.kind === 'digest' && published && reloadMode[outcome.url];
          })[0];
          var exhaustedStall = attempt >= MAX_ATTEMPTS && failed.filter(function (outcome) {
            return outcome.kind === 'stall';
          })[0];
          if (conclusive || attempt >= MAX_ATTEMPTS) {
            return { ok: false, outcome: exhaustedStall || conclusive || failed[0], exhaustedStall: !!exhaustedStall, conclusive: !!conclusive, failures: failures };
          }
          failed.forEach(function (outcome) {
            if (outcome.kind === 'digest' || outcome.kind === 'status') reloadMode[outcome.url] = true;
          });
          pending = files.filter(function (file) {
            return failed.some(function (outcome) { return outcome.url === file.url; });
          });
          return sleep(BACKOFF_MS[Math.min(attempt - 1, BACKOFF_MS.length - 1)]).then(round);
        });
      });
    }
    return round();
  }

  function finish(result) {
    if (result.ok) {
      if (result.failures.length) {
        var last = result.failures[result.failures.length - 1];
        observe('retry-recovered', 'Entry files recovered after ' + result.failures.length + ' failed request(s); last: ' + last.name + ' ' + last.message, appUrl);
      }
      start();
      return;
    }
    var outcome = result.outcome;
    if (check && check.addProbe) {
      check.addProbe({
        url: outcome.url, status: outcome.status, bytes: outcome.bytes, contentType: '',
        digest: outcome.kind === 'digest' ? 'mismatch' : 'not-checked',
        error: outcome.kind + ': ' + outcome.message, elapsedMs: null,
        attempts: result.failures.slice(-8)
      });
    }
    if (result.stale) {
      check.fail('客户端已更新，请重新加载', new Error('Published client build mismatch'), outcome.url, 'resource');
    } else if (result.exhaustedStall) {
      // Repeatedly stalled bytes are already proven unavailable. A native
      // module request cannot observe their progress and could hang again.
      allowReload = false;
      check.fail('启动文件下载停滞', new Error(outcome.name + ' ' + outcome.message), outcome.url, 'resource');
    } else if (result.conclusive) {
      check.fail('启动文件校验未通过', new Error(outcome.name + ' ' + outcome.message), outcome.url, 'resource');
    } else {
      // Three prewarm attempts failed in transit. Leave the final verdict to
      // the browser's own loader, exactly as before prewarming existed, and do
      // not spend another automatic reload on it.
      allowReload = false;
      observe('entry-prewarm-failed', outcome.name + ' ' + outcome.kind + ': ' + outcome.message, outcome.url);
      start(true);
    }
  }

  var canPrewarm = !!(window.fetch && window.Promise && window.crypto && crypto.subtle && window.btoa);
  var ready = document.readyState !== 'loading' ? Promise.resolve() : new Promise(function (resolve) {
    document.addEventListener('DOMContentLoaded', resolve, { once: true });
  });
  Promise.all([ready, controllerInfo().then(prepareLegacyController)]).then(function () {
    // Without Web Crypto (insecure origin) the browser's own SRI check and the
    // single automatic reload remain.
    if (!canPrewarm) return start(true);
    return prewarm().then(finish);
  }).catch(function (error) {
    check.fail('启动依赖加载失败', error, vendorUrl, 'resource');
  });
})();
