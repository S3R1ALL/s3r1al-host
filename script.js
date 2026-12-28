/* S3R1AL Host - plain ES5 for PS4 browser (FW 4.00+) */
(function () {
  "use strict";

  var STATUS_SUPPORTED = "SUPPORTED";
  var STATUS_NONE = "NOT DOCUMENTED AS SUPPORTED";
  var STATUS_UNKNOWN = "UNKNOWN / UNVERIFIED";

  var db = null;
  var sourceMap = {};
  var fwMap = {};
  var detection = { version: null, method: "Reading browser information" };
  var activeVersion = "";
  var swRegistration = null;
  var bootStart = 0;
  var BOOT_MIN_MS = 4000;

  function $(id) { return document.getElementById(id); }
  function setText(id, value) {
    var el = $(id);
    if (el) { el.textContent = value; }
  }
  function clearEl(el) {
    while (el && el.firstChild) { el.removeChild(el.firstChild); }
  }
  function makeEl(tag, className, text) {
    var el = document.createElement(tag);
    if (className) { el.className = className; }
    if (text !== undefined && text !== null) { el.textContent = text; }
    return el;
  }

  /* ---------- Firmware detection (pure, testable) ---------- */
  function detectFirmwareFromUA(ua) {
    ua = String(ua || "");
    var m = ua.match(/PlayStation 4\/(\d{1,2}\.\d{1,2})/);
    if (m) {
      return { version: m[1], method: "PS4 User-Agent (8.00+ format)" };
    }
    m = ua.match(/PlayStation 4 (\d{1,2}\.\d{1,2})/);
    if (m) {
      return { version: m[1], method: "PS4 User-Agent (pre-8.00 format)" };
    }
    if (ua.indexOf("PlayStation 5") !== -1) {
      return { version: null, method: "PS5 User-Agent detected (S3R1AL is for PS4)" };
    }
    return { version: null, method: "No PS4 firmware in User-Agent (manual selection required)" };
  }

  function statusClass(status) {
    if (status === STATUS_SUPPORTED) { return "supported"; }
    if (status === STATUS_NONE) { return "not-documented"; }
    return "unknown";
  }

  function badge(status) {
    return makeEl("span", "status-badge " + statusClass(status), status);
  }

  function sourceUrl(id) {
    return sourceMap[id] ? sourceMap[id].url : null;
  }

  function appendSourceLinks(container, ids, showCredit) {
    clearEl(container);
    var count = 0;
    for (var i = 0; i < ids.length; i++) {
      var src = sourceMap[ids[i]];
      if (!src) { continue; }
      count++;
      var a = makeEl("a", "link-item");
      a.href = src.url;
      a.appendChild(makeEl("strong", null, src.name));
      var detail = src.license + (showCredit ? " | " + src.credit : "");
      a.appendChild(makeEl("span", null, detail));
      container.appendChild(a);
    }
    if (count === 0) {
      container.appendChild(makeEl("p", "muted", "No documentation links available."));
    }
  }

  /* ---------- Navigation ---------- */
  function activateSection(name, updateHash) {
    var buttons = document.querySelectorAll("[data-section]");
    var panels = document.querySelectorAll("[data-panel]");
    var i;
    for (i = 0; i < buttons.length; i++) {
      var on = buttons[i].getAttribute("data-section") === name;
      buttons[i].className = on ? "nav-btn active" : "nav-btn";
      if (on) { buttons[i].setAttribute("aria-current", "page"); }
      else { buttons[i].removeAttribute("aria-current"); }
    }
    for (i = 0; i < panels.length; i++) {
      var active = panels[i].getAttribute("data-panel") === name;
      panels[i].className = active ? "panel active" : "panel";
      if (active) { panels[i].removeAttribute("hidden"); }
      else { panels[i].setAttribute("hidden", "hidden"); }
    }
    if (updateHash !== false && window.location.hash !== "#" + name) {
      window.location.hash = name;
    }
    window.scrollTo(0, 0);
    updateDiagnostics();
  }

  function initNavigation() {
    var navButtons = document.querySelectorAll("[data-section]");
    var gotoButtons = document.querySelectorAll("[data-goto]");
    var i;
    for (i = 0; i < navButtons.length; i++) {
      navButtons[i].addEventListener("click", function () {
        activateSection(this.getAttribute("data-section"), true);
      });
    }
    for (i = 0; i < gotoButtons.length; i++) {
      gotoButtons[i].addEventListener("click", function () {
        activateSection(this.getAttribute("data-goto"), true);
      });
    }
    /* Controller-friendly left/right movement across the nav row. */
    for (i = 0; i < navButtons.length; i++) {
      navButtons[i].addEventListener("keydown", function (e) {
        var idx = -1;
        for (var j = 0; j < navButtons.length; j++) {
          if (navButtons[j] === this) { idx = j; break; }
        }
        var next = -1;
        if (e.key === "ArrowRight" || e.key === "ArrowDown") { next = (idx + 1) % navButtons.length; }
        if (e.key === "ArrowLeft" || e.key === "ArrowUp") { next = (idx - 1 + navButtons.length) % navButtons.length; }
        if (next !== -1) {
          e.preventDefault();
          navButtons[next].focus();
        }
      });
    }
    window.addEventListener("hashchange", function () {
      var name = window.location.hash.replace(/^#/, "");
      var found = false;
      for (var j = 0; j < navButtons.length; j++) {
        if (navButtons[j].getAttribute("data-section") === name) { found = true; break; }
      }
      activateSection(found ? name : "home", false);
    });
  }

  /* ---------- Network / diagnostics ---------- */
  function updateNetworkStatus() {
    var online = navigator.onLine !== false;
    var pill = $("status-online");
    pill.textContent = online ? "ONLINE" : "OFFLINE";
    pill.className = "pill " + (online ? "online" : "offline");
    setText("home-network", online ? "ONLINE" : "OFFLINE");
    setText("diag-online", online ? "ONLINE (navigator.onLine)" : "OFFLINE (navigator.onLine)");
  }

  function updateDiagnostics() {
    setText("diag-fw", detection.version ? detection.version + " (" + detection.method + ")" : "NOT DETECTED");
    setText("diag-agent", navigator.userAgent || "Unavailable");
    setText("diag-viewport", window.innerWidth + " x " + window.innerHeight);
    setText("diag-host", window.location.host || "local file");
  }

  /* ---------- Firmware checker ---------- */
  function populateSelector() {
    var sel = $("fw-select");
    clearEl(sel);
    var opt = makeEl("option", null, "USE AUTO-DETECTED FIRMWARE" + (detection.version ? " (" + detection.version + ")" : " (NONE)"));
    opt.value = "";
    sel.appendChild(opt);
    var versions = [];
    for (var i = 0; i < db.firmwares.length; i++) { versions.push(db.firmwares[i].version); }
    versions.sort(function (a, b) { return parseFloat(b) - parseFloat(a); });
    for (var j = 0; j < versions.length; j++) {
      var v = versions[j];
      var entry = fwMap[v];
      var o = makeEl("option", null, v + "  -  " + entry.status);
      o.value = v;
      sel.appendChild(o);
    }
    if (detection.version && fwMap[detection.version]) {
      sel.value = detection.version;
    }
  }

  function runSearch() {
    var chosen = $("fw-select").value;
    var version = chosen || detection.version || "";
    var entry = version ? fwMap[version] : null;

    activeVersion = version;
    setText("result-version", version || "NOT DETECTED");
    clearEl($("result-links"));

    if (entry) {
      var b = badge(entry.status);
      var existing = $("result-status");
      existing.parentNode.replaceChild(b, existing);
      b.id = "result-status";
      setText("result-chain", entry.chain);
      setText("result-notes", entry.notes);
      appendSourceLinks($("result-links"), entry.sources, true);
      setText("result-toolkit", entry.status === STATUS_SUPPORTED
        ? "Official upstream project links are available in the TOOLKIT section for " + entry.version + "."
        : "No verified exploit host is listed for " + entry.version + ". Only diagnostics and documentation are available.");
    } else {
      var unk = badge(STATUS_UNKNOWN);
      var old = $("result-status");
      old.parentNode.replaceChild(unk, old);
      unk.id = "result-status";
      setText("result-chain", "No entry for this firmware in the local compatibility database.");
      setText("result-notes", version
        ? "\"" + version + "\" is not listed in data/firmware.json, or auto-detection is unavailable and no firmware was selected. Select an exact firmware from the list and press SEARCH."
        : "Automatic PS4 firmware detection is unavailable in this browser. Choose your exact firmware manually above and press SEARCH.");
      appendSourceLinks($("result-links"), ["psdevwiki_ua", "webkitty", "psdevwiki_vuln"], false);
      setText("result-toolkit", "Only general diagnostics and documentation are available until a documented firmware is selected.");
    }
    renderToolkit(version, entry);
  }

  /* ---------- Compatibility database ---------- */
  function renderDatabase() {
    var statusFilter = $("db-filter-status").value;
    var textFilter = $("db-search").value.replace(/^\s+|\s+$/g, "").toLowerCase();
    var list = $("db-list");
    clearEl(list);
    var shown = 0;
    for (var i = 0; i < db.firmwares.length; i++) {
      var e = db.firmwares[i];
      if (statusFilter !== "ALL" && e.status !== statusFilter) { continue; }
      if (textFilter && e.version.toLowerCase().indexOf(textFilter) === -1) { continue; }
      shown++;
      var row = makeEl("div", "db-row");
      row.appendChild(makeEl("span", "db-version", e.version));
      row.appendChild(badge(e.status));
      row.appendChild(makeEl("span", "db-chain", e.chain));
      var btn = makeEl("button", "btn", "CHECK");
      btn.type = "button";
      btn.setAttribute("data-check-version", e.version);
      btn.addEventListener("click", function () {
        $("fw-select").value = this.getAttribute("data-check-version");
        runSearch();
        activateSection("checker", true);
      });
      row.appendChild(btn);
      list.appendChild(row);
    }
    setText("db-count", shown + " of " + db.firmwares.length + " entries shown");
  }

  /* ---------- Toolkit ---------- */
  function renderToolkit(version, entry) {
    setText("toolkit-firmware", version || "UNSELECTED");
    var box = $("toolkit-sources");
    if (entry && entry.status === STATUS_SUPPORTED) {
      appendSourceLinks(box, entry.sources, true);
    } else {
      clearEl(box);
      box.appendChild(makeEl("p", "muted", "No verified upstream exploit host is listed for this firmware in S3R1AL's database. Use the documentation links below and check upstream sources for the exact firmware:"));
      appendSourceLinks(box, ["webkitty", "psdevwiki_vuln", "consolemods"], false);
    }
  }

  function buildPayloadUrl() {
    var host = $("payload-ip").value.replace(/^\s+|\s+$/g, "");
    var port = $("payload-port").value.replace(/^\s+|\s+$/g, "");
    var result = $("payload-url-result");
    var link = $("open-payload-url");
    if (link) { link.parentNode.removeChild(link); }
    if (!/^[a-zA-Z0-9.\-:]+$/.test(host) || !/^\d{1,5}$/.test(port) || parseInt(port, 10) < 1 || parseInt(port, 10) > 65535) {
      result.textContent = "Invalid IP/hostname or port. Use an address like 192.168.1.10 and port 1-65535.";
      return;
    }
    var url = "http://" + host + ":" + parseInt(port, 10) + "/";
    result.textContent = "URL: " + url;
    var a = makeEl("a", "link-item", "OPEN " + url + " (leaves S3R1AL Host)");
    a.id = "open-payload-url";
    a.href = url;
    result.parentNode.appendChild(a);
  }

  function probeGoldhen() {
    var out = $("probe-result");
    out.textContent = "Checking http://127.0.0.1:9090/status ...";
    var xhr = new XMLHttpRequest();
    var done = false;
    var timer = window.setTimeout(function () {
      if (!done) {
        done = true;
        if (xhr.abort) { xhr.abort(); }
        out.textContent = "No answer within 3 seconds. GoldHEN may not be running, or the browser blocked the local request. This is not proof that GoldHEN is absent.";
      }
    }, 3000);
    xhr.onreadystatechange = function () {
      if (done || xhr.readyState !== 4) { return; }
      done = true;
      window.clearTimeout(timer);
      if (xhr.status >= 200 && xhr.status < 400) {
        out.textContent = "Local endpoint answered (HTTP " + xhr.status + "): " + (xhr.responseText || "").substring(0, 240)
          + " | A response suggests GoldHEN's local status service is reachable, but S3R1AL cannot verify exploit state.";
      } else {
        out.textContent = "Request failed or was blocked (HTTP " + xhr.status + "). GoldHEN may not be running; browser security rules can also block this check.";
      }
    };
    try {
      xhr.open("GET", "http://127.0.0.1:9090/status", true);
      xhr.send(null);
    } catch (e) {
      done = true;
      window.clearTimeout(timer);
      out.textContent = "The browser blocked this diagnostic request (" + e.message + ").";
    }
  }

  /* ---------- Service worker / offline cache ---------- */
  function serviceWorkerMessageHandler(event) {
    if (!event.data || !event.data.type) { return; }
    if (event.data.type === "CACHE_STATUS") {
      setText("sw-status", event.data.active ? "ACTIVE (" + event.data.cache + ")" : "NOT ACTIVE");
      setText("cache-count", String(event.data.count));
    } else if (event.data.type === "CACHE_UPDATED") {
      setText("cache-result", event.data.ok
        ? "Interface cache refreshed (" + event.data.count + " files). This does not cache external exploit payloads."
        : "Re-cache failed while " + event.data.error + ". Try again when online.");
      setText("cache-count", String(event.data.count));
    }
  }

  function sendSW(type) {
    var worker = (swRegistration && swRegistration.active)
      ? swRegistration.active
      : (navigator.serviceWorker && navigator.serviceWorker.controller);
    if (!worker || !worker.postMessage) {
      setText("cache-result", window.applicationCache
        ? "No service worker; this browser uses AppCache. Load the page once while online to cache the interface."
        : "No active offline cache in this browser or context.");
      return;
    }
    worker.postMessage({ type: type });
  }

  function appCacheStateName(status) {
    if (status === 1) { return "APP CACHE READY (LEGACY PS4 OFFLINE)"; }
    if (status === 2) { return "APP CACHE CHECKING..."; }
    if (status === 3) { return "APP CACHE DOWNLOADING..."; }
    if (status === 4) { return "APP CACHE UPDATE READY"; }
    if (status === 5) { return "APP CACHE OBSOLETE"; }
    return "NO OFFLINE CACHE YET";
  }

  function initAppCacheFallback() {
    var ac = window.applicationCache;
    if (!ac) {
      setText("sw-status", "NO SERVICE WORKER OR APPCACHE");
      setText("cache-count", "0");
      setText("cache-result", "This browser does not expose service workers or AppCache. S3R1AL Host works online over a local HTTP server or free static hosting.");
      return;
    }
    setText("sw-status", appCacheStateName(ac.status));
    setText("cache-count", ac.status === 1 ? "10 (AppCache)" : "--");
    setText("cache-result", "Legacy AppCache is available. Load this page once while the server is on to cache the interface for offline use.");
    ac.addEventListener("cached", function () {
      setText("sw-status", appCacheStateName(1));
      setText("cache-count", "10 (AppCache)");
      setText("cache-result", "Interface cached for offline use with the PC off. Re-open the same URL to use it offline.");
    });
    ac.addEventListener("updateready", function () {
      setText("sw-status", appCacheStateName(4));
      setText("cache-result", "AppCache update downloaded. Reload the page to use the updated interface.");
    });
    ac.addEventListener("error", function () {
      setText("cache-result", "AppCache did not finish. Serve the folder with 'python serve.py' so the manifest is sent as text/cache-manifest.");
    });
  }

  function initServiceWorker() {
    if (window.location.protocol === "file:") {
      setText("sw-status", "UNAVAILABLE ON file:// (USE LOCAL HTTP SERVER)");
      setText("cache-count", "0");
      return;
    }
    if (!("serviceWorker" in navigator)) {
      initAppCacheFallback();
      return;
    }
    navigator.serviceWorker.addEventListener("message", serviceWorkerMessageHandler);
    navigator.serviceWorker.register("./service-worker.js").then(function (reg) {
      swRegistration = reg;
      setText("sw-status", "REGISTERED");
      var readyReg = reg.active ? reg : null;
      if (!readyReg && navigator.serviceWorker.ready) {
        navigator.serviceWorker.ready.then(function (r) {
          swRegistration = r;
          setText("sw-status", "ACTIVE");
          sendSW("GET_CACHE_STATUS");
        });
      } else {
        setText("sw-status", "ACTIVE");
        sendSW("GET_CACHE_STATUS");
      }
    }).catch(function (err) {
      setText("sw-status", "REGISTRATION FAILED");
      setText("cache-result", "Service worker could not register: " + err.message + ". Offline caching unavailable.");
    });
  }

  /* ---------- Mathematically generated UI tones (no audio files) ---------- */
  var audioCtx = null;
  var soundEnabled = true;
  var lastFocusSound = 0;

  function updateSoundToggle() {
    setText("sound-toggle-btn", "SOUND: " + (soundEnabled ? "ON" : "OFF"));
    setText("sound-result", soundEnabled
      ? "Sound is enabled. Tones are generated mathematically by the browser; PS4 browser audio may require a button press first."
      : "Sound is muted.");
  }

  function getAudioContext() {
    if (audioCtx) { return audioCtx; }
    var Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) { return null; }
    try { audioCtx = new Ctor(); } catch (e) { audioCtx = null; }
    return audioCtx;
  }

  /* Pure sine tones with short exponential envelopes.
     Focus: D5 = 587.33 Hz. Press: C5 = 523.25 Hz + G5 = 783.99 Hz (3:2 fifth). */
  function playTone(freq, duration, volume, delay) {
    if (!soundEnabled) { return; }
    var ctx = getAudioContext();
    if (!ctx) { return; }
    try {
      if (ctx.state === "suspended" && ctx.resume) { ctx.resume(); }
      var t0 = ctx.currentTime + (delay || 0);
      var osc = ctx.createOscillator();
      var gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, t0);
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(volume, t0 + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + duration + 0.01);
    } catch (e) { /* Audio unavailable: fail silently. */ }
  }

  function playFocusSound() {
    var now = Date.now ? Date.now() : (new Date()).getTime();
    if (now - lastFocusSound < 70) { return; }
    lastFocusSound = now;
    playTone(587.33, 0.045, 0.045, 0);
  }

  function playClickSound() {
    playTone(523.25, 0.075, 0.06, 0);
    playTone(783.99, 0.075, 0.045, 0.015);
  }

  function initSounds() {
    try {
      if (window.localStorage.getItem("s3r1al-sound") === "off") { soundEnabled = false; }
    } catch (e) { /* localStorage unavailable: use default. */ }
    updateSoundToggle();
    $("sound-toggle-btn").addEventListener("click", function () {
      soundEnabled = !soundEnabled;
      try { window.localStorage.setItem("s3r1al-sound", soundEnabled ? "on" : "off"); } catch (e) {}
      updateSoundToggle();
      if (soundEnabled) { playClickSound(); }
    });
    document.addEventListener("focus", function (e) {
      var t = e.target;
      if (!t || !t.className) { return; }
      var c = " " + t.className + " ";
      if (c.indexOf(" nav-btn ") !== -1 || c.indexOf(" btn") !== -1 ||
          c.indexOf(" link-item ") !== -1 || c.indexOf(" select-lg ") !== -1 ||
          c.indexOf(" input-lg ") !== -1) {
        playFocusSound();
      }
    }, true);
    document.addEventListener("click", function (e) {
      var t = e.target;
      if (!t || !t.className) { return; }
      var c = " " + t.className + " ";
      if (c.indexOf(" nav-btn ") !== -1 || c.indexOf(" btn") !== -1 ||
          c.indexOf(" link-item ") !== -1) {
        playClickSound();
      }
    });
  }

  /* ---------- Data loading ---------- */
  function hideBootOverlay() {
    var el = $("boot-overlay");
    if (el && !el.hidden) { el.hidden = true; }
  }

  function scheduleBootHide() {
    var now = Date.now ? Date.now() : (new Date()).getTime();
    setTimeout(hideBootOverlay, Math.max(0, BOOT_MIN_MS - (now - bootStart)));
  }

  function loadDatabase() {
    var xhr = new XMLHttpRequest();
    xhr.onreadystatechange = function () {
      if (xhr.readyState !== 4) { return; }
      if (xhr.status === 200 || xhr.status === 0) {
        try {
          db = JSON.parse(xhr.responseText);
          sourceMap = db.sources || {};
          fwMap = {};
          for (var i = 0; i < db.firmwares.length; i++) {
            fwMap[db.firmwares[i].version] = db.firmwares[i];
          }
          setText("home-db-count", db.firmwares.length + " versions");
          setText("db-meta", "Local database: data/firmware.json | Updated " + db.updated + " | " + db.firmwares.length + " versions | " + db.statusDefinitions[STATUS_SUPPORTED]);
          populateSelector();
          renderDatabase();
          runSearch();
          scheduleBootHide();
        } catch (e) {
          showDatabaseError("Database file could not be parsed: " + e.message);
        }
      } else {
        showDatabaseError("Could not load data/firmware.json (HTTP " + xhr.status + "). Serve this folder over HTTP, e.g. python -m http.server 8000.");
      }
    };
    try {
      xhr.open("GET", "./data/firmware.json", true);
      xhr.send(null);
    } catch (e) {
      showDatabaseError("Could not request data/firmware.json: " + e.message);
    }
  }

  function showDatabaseError(msg) {
    scheduleBootHide();
    setText("home-db-count", "ERROR");
    setText("db-meta", msg);
    setText("result-chain", msg);
    setText("result-notes", "Compatibility checks are unavailable until data/firmware.json loads.");
    setText("db-count", "0 entries");
  }

  /* ---------- Init ---------- */
  function init() {
    detection = detectFirmwareFromUA(navigator.userAgent);
    setText("detected-firmware", detection.version || "NOT DETECTED");
    setText("detection-method", detection.method);
    setText("home-detected", detection.version || "NOT DETECTED");
    setText("fw-detected-label", detection.version || "NOT DETECTED");
    setText("fw-detected-sub", detection.method);

    initNavigation();
    updateNetworkStatus();
    updateDiagnostics();
    window.addEventListener("online", updateNetworkStatus);
    window.addEventListener("offline", updateNetworkStatus);
    window.addEventListener("resize", updateDiagnostics);

    $("search-btn").addEventListener("click", runSearch);
    $("db-filter-status").addEventListener("change", renderDatabase);
    $("db-search").addEventListener("input", renderDatabase);
    $("build-url-btn").addEventListener("click", buildPayloadUrl);
    $("probe-goldhen-btn").addEventListener("click", probeGoldhen);
    $("cache-check-btn").addEventListener("click", function () { sendSW("GET_CACHE_STATUS"); });
    $("cache-refresh-btn").addEventListener("click", function () { sendSW("UPDATE_CACHE"); });

    if (window.location.hostname && window.location.hostname !== "0.0.0.0") {
      $("payload-ip").value = window.location.hostname;
    }

    bootStart = Date.now ? Date.now() : (new Date()).getTime();
    initSounds();
    initServiceWorker();
    loadDatabase();

    var start = window.location.hash.replace(/^#/, "");
    var valid = false;
    var nav = document.querySelectorAll("[data-section]");
    for (var i = 0; i < nav.length; i++) {
      if (nav[i].getAttribute("data-section") === start) { valid = true; break; }
    }
    activateSection(valid ? start : "home", false);
  }

  window.S3R1AL = {
    detectFirmwareFromUA: detectFirmwareFromUA,
    statusClass: statusClass,
    runSearch: runSearch,
    activateSection: activateSection,
    getDatabase: function () { return db; }
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
