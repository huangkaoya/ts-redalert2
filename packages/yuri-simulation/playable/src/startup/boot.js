/* Kept as an inline, ES5 script: it must run even if the module graph cannot. */
(function () {
  'use strict';
  var config = __RA2WEB_STARTUP_CONFIG__;
  var startedAt = Date.now();
  var diagnosticId = startedAt.toString(36) + '-' + Math.random().toString(36).slice(2, 10);
  var active = true;
  var mounted = false;
  var failed = false;
  var uiReady = false;
  var slow = false;
  var reportedFailure = false;
  var reportedObservation = false;
  var reportTimer;
  var elements = {};
  var errors = [];
  var observations = [];
  var probes = [];
  var pendingProbes = 0;
  var failedAt = 0;
  var entryHooks = {};
  var controller = null;
  var phases = [];
  var phase = 'entry';
  var progressValue = 15;
  var activeDownloads = 0;
  var statusText = '正在启动客户端...';
  var detailText = '正在检测客户端配置、界面资源和游戏资源清单。';
  var uploadStatus = 'not-sent';

  function safeUrl(value) {
    if (!value) return '';
    var link = document.createElement('a');
    link.href = String(value);
    // Exclude route, account and arbitrary query values. Only the build key is useful here.
    var version = (link.search || '').match(/(?:^\?|&)v=([^&]*)/);
    return link.protocol + '//' + link.host + link.pathname + (version ? '?v=' + version[1] : '');
  }

  function errorMessage(reason) {
    var message = typeof reason === 'string' ? reason : reason && reason.message;
    return typeof message === 'string'
      ? message.replace(/(?:https?|chrome-extension|moz-extension|safari-web-extension):\/\/[^\s"'<>]+/g, safeUrl).slice(0, 800)
      : '';
  }

  function isClientScript(value) {
    if (!value) return false;
    var link = document.createElement('a');
    link.href = String(value);
    if (link.protocol !== location.protocol || link.host !== location.host) return false;
    if (config.scriptPaths) return config.scriptPaths.some(function (path) {
      var expected = document.createElement('a');
      expected.href = path;
      return link.pathname === expected.pathname;
    });
    return config.scriptRoots.some(function (root) {
      return link.pathname.indexOf(root) === 0;
    });
  }

  function errorLocation(reason, filename) {
    // An explicit external filename is not made ours by a wrapping app stack.
    if (filename && !isClientScript(filename)) return filename;
    var stack = reason && reason.stack;
    if (typeof stack !== 'string') return filename || '';
    var lines = stack.split('\n');
    for (var i = 0; i < lines.length && i < 12; i++) {
      // Attribute the throw site, not a later app/Sentry frame wrapping an extension.
      if (!/^\s*at\s/.test(lines[i]) && lines[i].indexOf('@') < 0) continue;
      var match = lines[i].match(/(?:https?|chrome-extension|moz-extension|safari-web-extension):\/\/[^\s)]+/);
      if (match) return match[0].replace(/:\d+(?::\d+)?$/, '');
    }
    return filename || '';
  }

  function unconfirmedAttribution(value) {
    if (!value) return 'unattributed';
    var link = document.createElement('a');
    link.href = String(value);
    return /^(chrome-extension|moz-extension|safari-web-extension):$/.test(link.protocol) || link.host !== location.host
      ? 'external' : 'unattributed';
  }

  function addRecord(list, kind, reason, resourceUrl, attribution, event) {
    var description = errorMessage(reason) || (resourceUrl ? '无法加载 ' + safeUrl(resourceUrl) : '浏览器未能完成此启动步骤。');
    var record = { kind: kind, message: description, url: safeUrl(resourceUrl), phase: phase, attribution: attribution };
    if (reason && typeof reason.name === 'string') record.name = reason.name.slice(0, 80);
    if (event && event.lineno > 0) record.line = event.lineno;
    if (event && event.colno > 0) record.column = event.colno;
    if (list.length < 8 && !list.some(function (item) {
      return item.kind === record.kind && item.message === record.message && item.url === record.url;
    })) list.push(record);
    return record;
  }

  function flushObservation() {
    if (!active || failed || reportedObservation || !observations.length) return;
    reportedObservation = true;
    report('loading');
  }

  function observe(kind, reason, resourceUrl, attribution, event) {
    if (!active) return;
    addRecord(observations, kind, reason, resourceUrl, attribution, event);
    if (slow) flushObservation();
  }

  function base64(buffer) {
    var bytes = new Uint8Array(buffer);
    var text = '';
    for (var i = 0; i < bytes.length; i++) text += String.fromCharCode(bytes[i]);
    return btoa(text);
  }

  function addProbe(record) {
    if (!record || probes.length >= 6) return;
    record.url = safeUrl(record.url);
    record.phase = phase;
    probes.push(record);
  }

  // What does this exact URL answer right now? One bounded request separates
  // "nothing arrived" from "an error page / another build's bytes arrived".
  function probe(resourceUrl, integrity) {
    var url = safeUrl(resourceUrl);
    if (!window.fetch || !resourceUrl || probes.length >= 6 || probes.some(function (item) { return item.url === url; })) return;
    var record = { url: url, phase: phase, status: null, bytes: null, contentType: '', digest: integrity ? 'unknown' : 'not-checked', error: '', elapsedMs: null };
    var began = Date.now();
    var done = false;
    var aborter = window.AbortController ? new AbortController() : null;
    probes.push(record);
    pendingProbes++;
    function finish() {
      if (done) return;
      done = true;
      clearTimeout(timer);
      record.elapsedMs = Date.now() - began;
      pendingProbes--;
    }
    var timer = setTimeout(function () {
      record.error = record.error || 'probe timed out';
      finish();
      if (aborter) aborter.abort();
    }, 4000);
    try {
      fetch(resourceUrl, aborter ? { cache: 'no-store', signal: aborter.signal } : { cache: 'no-store' }).then(function (response) {
        record.status = response.status;
        record.contentType = String(response.headers.get('Content-Type') || '').slice(0, 80);
        return response.arrayBuffer();
      }).then(function (buffer) {
        if (done) return;
        record.bytes = buffer.byteLength;
        if (!integrity || !window.crypto || !crypto.subtle) return;
        return crypto.subtle.digest('SHA-384', buffer).then(function (hash) {
          record.digest = 'sha384-' + base64(hash) === integrity ? 'match' : 'mismatch';
        });
      }).catch(function (error) {
        if (!done) record.error = errorMessage(error) || 'probe failed';
      }).then(finish);
    } catch (error) {
      record.error = errorMessage(error) || 'probe unavailable';
      finish();
    }
  }

  function serviceWorkerInfo() {
    var container = navigator.serviceWorker;
    return {
      supported: !!container,
      controlled: !!(container && container.controller),
      version: controller && typeof controller.version === 'string' ? controller.version : null,
      cacheProtocol: controller && typeof controller.cacheProtocol === 'number' ? controller.cacheProtocol : null
    };
  }

  function connectionInfo() {
    var connection = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    if (!connection) return null;
    return {
      type: connection.type || null,
      effectiveType: connection.effectiveType || null,
      downlink: typeof connection.downlink === 'number' ? connection.downlink : null,
      rtt: typeof connection.rtt === 'number' ? connection.rtt : null,
      saveData: connection.saveData === true
    };
  }

  function resourceTimings() {
    if (!window.performance || !performance.getEntriesByType) return [];
    return performance.getEntriesByType('resource').filter(function (entry) {
      return entry.initiatorType === 'script' || entry.initiatorType === 'link';
    }).slice(0, 16).map(function (entry) {
      return {
        url: safeUrl(entry.name),
        initiatorType: entry.initiatorType,
        durationMs: Math.round(entry.duration),
        transferSize: entry.transferSize === undefined ? null : entry.transferSize,
        decodedBodySize: entry.decodedBodySize === undefined ? null : entry.decodedBodySize,
        // Zero is not an HTTP status. It can also mean hidden/unavailable timing information.
        responseStatus: entry.responseStatus > 0 ? entry.responseStatus : null
      };
    });
  }

  function snapshot(outcome) {
    return {
      diagnosticId: diagnosticId,
      outcome: outcome || (uiReady ? 'ready' : failed ? 'failed' : 'loading'),
      clientUiReady: uiReady,
      recoveredFromFailure: uiReady && failed,
      milestone: 'client-ui',
      assetVersion: config.assetVersion,
      phase: phase,
      progress: progressValue,
      elapsedMs: Date.now() - startedAt,
      pageUrl: safeUrl(location.href),
      userAgent: navigator.userAgent,
      online: typeof navigator.onLine === 'boolean' ? navigator.onLine : null,
      visibilityState: document.visibilityState || 'unknown',
      errors: errors.slice(),
      observations: observations.slice(),
      probes: probes.slice(),
      serviceWorker: serviceWorkerInfo(),
      connection: connectionInfo(),
      phases: phases.slice(),
      resources: resourceTimings(),
      uploadStatus: uploadStatus
    };
  }

  function report(outcome) {
    if (!config.endpoint) return;
    var endpoint = document.createElement('a');
    endpoint.href = config.endpoint;
    var isLocal = /^(localhost|127\.[\d.]+|\[::1\])$/.test(location.hostname);
    // Local previews can use their own receiver; never send their failures to production.
    if ((isLocal || location.protocol !== 'https:') && endpoint.host !== location.host) return;
    var context = snapshot(outcome);
    var request;
    function finish() {
      uploadStatus = request.status >= 200 && request.status < 300 ? 'sent' : 'failed';
      if (uploadStatus === 'failed') console.warn('[startup] Diagnostic upload failed', request.status || 'network');
    }
    try {
      request = new XMLHttpRequest();
      request.open('POST', config.endpoint, true);
      request.timeout = 8000;
      request.setRequestHeader('Content-Type', 'application/json');
      uploadStatus = 'sending';
      request.onload = finish;
      request.onerror = finish;
      request.ontimeout = finish;
      request.send(JSON.stringify({
        eventType: outcome === 'ready' ? 'client_session_started' : outcome === 'failed' ? 'script_error' : 'handled_error',
        buildVersion: config.assetVersion,
        pageUrl: context.pageUrl,
        visibilityState: context.visibilityState,
        screen: 'Startup',
        message: outcome === 'ready' ? 'Startup client UI ready' : outcome === 'failed' ? 'Startup failed: ' + errors[0].message : 'Startup still loading with observations',
        context: {
          startup: context,
          successSampleRate: config.successSampleRate,
          // Recovery and observed-error sessions must carry their final outcome.
          reportSampleRate: outcome === 'ready' && !failed && !observations.length ? config.successSampleRate : 1
        }
      }));
    } catch (error) {
      // A blocked diagnostics transport must preserve the original startup error.
      uploadStatus = 'failed';
      console.warn('[startup] Diagnostic transport unavailable', errorMessage(error));
    }
  }

  function flushFailure() {
    if (reportedFailure || !failed || uiReady) return;
    // A running probe is bounded to four seconds; its answer belongs in the report.
    if (pendingProbes > 0 && Date.now() - failedAt < 4500) {
      clearTimeout(reportTimer);
      reportTimer = setTimeout(flushFailure, 200);
      return;
    }
    reportedFailure = true;
    clearTimeout(reportTimer);
    report('failed');
  }

  function renderDownloadStatus() {
    if (elements.download) elements.download.hidden = !active || failed || activeDownloads === 0;
  }

  function beginDownload() {
    if (!active || failed) return function () {};
    var pending = true;
    activeDownloads++;
    renderDownloadStatus();
    return function () {
      if (!pending) return;
      pending = false;
      activeDownloads--;
      renderDownloadStatus();
    };
  }

  function render() {
    if (!mounted || !active) return;
    renderDownloadStatus();
    elements.status.textContent = statusText;
    elements.detail.textContent = detailText;
    elements.progress.setAttribute('aria-valuenow', String(progressValue));
    elements.bar.style.width = progressValue + '%';
    if (failed) {
      elements.panel.dataset.state = 'error';
      elements.title.textContent = '加载检测未通过';
      elements.retry.hidden = false;
      elements.diagnostics.hidden = false;
    }
  }

  function fail(message, reason, resourceUrl, kind, event) {
    if (!active) return;
    var record = addRecord(errors, kind || 'initialization', reason, resourceUrl, 'client', event);
    if (!failed) {
      failed = true;
      failedAt = Date.now();
      clearTimeout(slowTimer);
      statusText = message || '客户端未能继续加载';
      detailText = record.message;
      // Gather dependent-module error events from the same failure, then send once.
      reportTimer = setTimeout(flushFailure, 300);
    }
    render();
  }

  function onError(event) {
    var target = event.target;
    var tag = target && target.tagName;
    if (tag === 'SCRIPT' || (tag === 'LINK' && /^(modulepreload|stylesheet)$/.test(target.rel))) {
      var resourceUrl = target.src || target.href;
      if ((tag === 'SCRIPT' || target.rel === 'modulepreload') && isClientScript(resourceUrl)) {
        // The entry loader may spend its single automatic reload on this failure.
        try {
          if (entryHooks.recover && entryHooks.recover(resourceUrl)) return;
        } catch (error) {}
        probe(resourceUrl, target.integrity);
        fail('启动脚本或依赖加载失败', null, resourceUrl, 'resource');
      } else if (!/\/toy-sdk\.js(?:[?#]|$)/.test(String(resourceUrl || ''))) {
        observe('resource', null, resourceUrl, 'noncritical-resource');
      }
    } else if (target === window || event.error || event.message) {
      var scriptUrl = errorLocation(event.error, event.filename);
      if (isClientScript(scriptUrl)) fail('启动脚本执行失败', event.error || event.message, scriptUrl, 'javascript', event);
      else observe('javascript', event.error || event.message, scriptUrl, unconfirmedAttribution(scriptUrl), event);
    }
  }
  function onRejection(event) {
    var scriptUrl = errorLocation(event.reason);
    if (isClientScript(scriptUrl)) fail('客户端初始化失败', event.reason, scriptUrl, 'promise');
    else observe('promise', event.reason, scriptUrl, unconfirmedAttribution(scriptUrl));
  }
  function onOffline() { observe('offline', '浏览器当前处于离线状态。', '', 'network-state'); }

  var slowTimer = setTimeout(function () {
    if (!active || failed) return;
    slow = true;
    statusText = '加载时间较长';
    detailText = '启动尚未完成，可以查看诊断信息或重新加载。';
    render();
    if (mounted) {
      elements.panel.dataset.state = 'slow';
      elements.retry.hidden = false;
      elements.diagnostics.hidden = false;
    }
    flushObservation();
  }, 15000);

  function ready() {
    if (!active) return;
    uiReady = true;
    clearTimeout(reportTimer);
    try {
      if (entryHooks.ready) entryHooks.ready();
    } catch (error) {}
    if (failed || observations.length || Math.random() < config.successSampleRate) report('ready');
    active = false;
    clearTimeout(slowTimer);
    window.removeEventListener('error', onError, true);
    window.removeEventListener('unhandledrejection', onRejection);
    window.removeEventListener('offline', onOffline);
    if (mounted) elements.host.remove();
    delete window.__ra2webStartupLoadCheck;
  }

  function mount() {
    if (mounted || !active) return;
    elements = {
      host: document.getElementById('startup-load-check-host'),
      panel: document.getElementById('startup-load-check'),
      title: document.getElementById('startup-load-check-title'),
      status: document.getElementById('startup-load-check-status'),
      detail: document.getElementById('startup-load-check-detail'),
      progress: document.getElementById('startup-load-check-progress'),
      bar: document.getElementById('startup-load-check-progress-bar'),
      download: document.getElementById('startup-load-check-download'),
      retry: document.getElementById('startup-load-check-retry'),
      diagnostics: document.getElementById('startup-load-check-diagnostics'),
      diagnosticText: document.getElementById('startup-load-check-diagnostic-text')
    };
    mounted = true;
    elements.diagnostics.onclick = function () {
      elements.diagnosticText.hidden = false;
      var diagnostic = snapshot();
      delete diagnostic.userAgent;
      elements.diagnosticText.value = JSON.stringify(diagnostic, function (_key, value) {
        if (typeof value !== 'string') return value;
        return value.replace(/(?:https?|wss?):\/\/[^\s"'<>]+/gi, function (raw) {
          var link = document.createElement('a');
          link.href = raw;
          return link.protocol + '//' + link.host + link.pathname;
        }).replace(/(\b(?:Authorization|Cookie|Set-Cookie)\s*[:=]\s*)[^\r\n]*/gi, '$1[redacted]')
          .replace(/((?:\\*["'])(?:password|passwd|token|authorization|cookie|roomId|ownerId|playerName)(?:\\*["'])\s*:\s*)(\\*["'])(.*?)(\\*["'])/gi,
            function (_match, prefix, open, _value, close) { return prefix + open + '[redacted]' + close; })
          .replace(/\b(password|passwd|token|roomId|ownerId|playerName)\s*[:=]\s*[^\s,;]+/gi, '$1=[redacted]')
          .replace(/(Timeout reached for command\s+)([A-Za-z][A-Za-z0-9_-]*)[^\n]*/gi, '$1$2 [arguments omitted]');
      }, 2);
      elements.diagnosticText.focus();
      elements.diagnosticText.select();
      if (typeof elements.diagnosticText.setSelectionRange === 'function') {
        elements.diagnosticText.setSelectionRange(0, elements.diagnosticText.value.length);
      }
      function legacyCopy() {
        try { return document.execCommand('copy') === true; } catch (_) { return false; }
      }
      function complete(copied) {
        elements.diagnostics.textContent = copied ? '已复制错误信息' : '复制失败，请长按上方文本复制';
        elements.diagnostics.disabled = false;
      }
      elements.diagnostics.disabled = true;
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(elements.diagnosticText.value).then(function () {
            complete(true);
          }, function () { complete(legacyCopy()); });
        } else complete(legacyCopy());
      } catch (_) { complete(legacyCopy()); }
    };
    document.body.classList.remove('no-js');
    render();
  }

  window.__ra2webStartupLoadCheck = {
    mount: mount,
    ready: ready,
    fail: fail,
    beginDownload: beginDownload,
    // Recoveries (a retry or an automatic reload that saved this startup) are
    // observations: the session is reported in full even though it succeeded.
    observe: observe,
    addProbe: addProbe,
    setEntryHooks: function (hooks) { entryHooks = hooks || {}; },
    setController: function (info) { controller = info || null; },
    setPhase: function (message, description, value) {
      if (!active || failed) return;
      phase = message;
      if (phases.length < 12) phases.push({ phase: phase, elapsedMs: Date.now() - startedAt });
      statusText = message;
      if (description) detailText = description;
      if (typeof value === 'number' && isFinite(value)) progressValue = Math.max(0, Math.min(100, Math.round(value)));
      render();
    },
    setProgress: function (value) {
      if (!active || failed || typeof value !== 'number' || !isFinite(value)) return;
      progressValue = Math.max(0, Math.min(100, Math.round(value)));
      render();
    }
  };
  window.__ra2webStartupDiagnostic = { snapshot: snapshot };
  window.addEventListener('error', onError, true);
  window.addEventListener('unhandledrejection', onRejection);
  window.addEventListener('offline', onOffline);

  function checkBrowser() {
    try {
      // Syntax retained by the browser build (class static blocks are transpiled).
      eval('class C { field = 1; async test(...args) { let spread = {...({a: 2})}; return spread?.a ?? 0; } }');
    } catch (error) {
      return '当前浏览器不支持客户端所需的 JavaScript 语法，请更新系统或浏览器。';
    }
    if (!window.WebAssembly || !window.Promise || !Promise.any || !window.URL || !window.MutationObserver || !window.fetch) {
      return '当前浏览器缺少客户端所需的 WebAssembly、Promise.any 或网络接口，请更新系统或浏览器。';
    }
    if (!window.Blob || !Blob.prototype.arrayBuffer) return '当前浏览器不支持资源文件读取，请更新系统或浏览器。';
    if (!window.crypto || typeof crypto.getRandomValues !== 'function') return '当前浏览器缺少安全随机数接口 crypto.getRandomValues，请更新系统或浏览器。';
    var canvas = document.createElement('canvas');
    if (!window.WebGLRenderingContext || !(canvas.getContext('webgl') || canvas.getContext('experimental-webgl'))) {
      return '浏览器无法创建 WebGL 图形环境，请检查硬件加速设置或更新浏览器。';
    }
    return '';
  }
  var unsupported = checkBrowser();
  window.browserSupported = !unsupported;
  if (unsupported) fail('当前浏览器不受支持', unsupported, '', 'compatibility');
  else if (navigator.onLine === false) onOffline();
})();
