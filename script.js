/* S3R1AL Host - plain ES5 for PS4 browser (FW 4.00+) */
(function () {
  "use strict";

  var STATUS_SUPPORTED = "SUPPORTED";
  var STATUS_NONE = "NOT DOCUMENTED AS SUPPORTED";
  var STATUS_UNKNOWN = "UNKNOWN / UNVERIFIED";

  var db = null;
  var sourceMap = {};
  var fwMap = {};
  var detection = { version: null, method: "" };
  var isPS4 = false;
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

  /* ---------- Firmware detection ---------- */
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

  function displayStatus(status) {
    if (status === STATUS_SUPPORTED) { return "SUPPORTED"; }
    if (status === STATUS_NONE) { return "NOT LISTED"; }
    if (status === STATUS_UNKNOWN) { return "UNKNOWN"; }
    return status || "UNKNOWN";
  }

  function badge(status) {
    return makeEl("span", "status-badge " + statusClass(status), displayStatus(status));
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
      container.appendChild(makeEl("p", "muted", "No links available."));
    }
  }

  /* ---------- Navigation ---------- */
  function activateSection(name, updateHash) {
    if (name === "checker") { name = "home"; }
    var buttons = document.querySelectorAll("[data-section]");
    var panels = document.querySelectorAll("[data-panel]");
    var i;
    for (i = 0; i < buttons.length; i++) {
      var on = buttons[i].getAttribute("data-section") === name;
      var cls = buttons[i].className.replace(/\s*active\s*/g, " ").replace(/^\s+|\s+$/g, "");
      buttons[i].className = on ? cls + " active" : cls;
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
    var navButtons = document.querySelectorAll(".main-nav [data-section]");
    var sectionButtons = document.querySelectorAll("[data-section]");
    var gotoButtons = document.querySelectorAll("[data-goto]");
    var i;
    for (i = 0; i < sectionButtons.length; i++) {
      sectionButtons[i].addEventListener("click", function () {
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
      if (name === "checker") { name = "home"; }
      var found = false;
      for (var j = 0; j < sectionButtons.length; j++) {
        if (sectionButtons[j].getAttribute("data-section") === name) { found = true; break; }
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
    setText("diag-online", online ? "ONLINE" : "OFFLINE");
  }

  function updateDiagnostics() {
    setText("diag-fw", detection.version ? detection.version + " (" + detection.method + ")" : detection.method);
    setText("diag-agent", navigator.userAgent || "Unavailable");
    setText("diag-viewport", window.innerWidth + " x " + window.innerHeight);
    setText("diag-host", window.location.host || "local file");
  }

  /* ---------- Firmware checker ---------- */
  function setResultDetailVisible(on) {
    $("result-detail").hidden = !on;
    $("chain-block").hidden = !on;
    $("notes-block").hidden = !on;
  }

  function populateSelector() {
    var sel = $("fw-select");
    clearEl(sel);
    var opt = makeEl("option", null, "AUTO" + (detection.version ? " (" + detection.version + ")" : " (NONE)"));
    opt.value = "";
    sel.appendChild(opt);
    var versions = [];
    for (var i = 0; i < db.firmwares.length; i++) { versions.push(db.firmwares[i].version); }
    versions.sort(function (a, b) { return parseFloat(b) - parseFloat(a); });
    for (var j = 0; j < versions.length; j++) {
      var v = versions[j];
      var o = makeEl("option", null, v + "  " + displayStatus(fwMap[v].status));
      o.value = v;
      sel.appendChild(o);
    }
    if (detection.version && fwMap[detection.version]) {
      sel.value = detection.version;
    }
    sel.disabled = false;
    $("search-btn").disabled = false;
  }

  function runSearch() {
    if (!db) { return; }
    var chosen = $("fw-select").value;
    var version = chosen || detection.version || "";
    if (!version) {
      activeVersion = "";
      setText("result-version", "SELECT FW");
      $("result-status").hidden = true;
      setResultDetailVisible(false);
      setText("result-empty", "Non-PS4 browser — pick FW manually");
      $("result-empty").hidden = false;
      renderToolkit("", null);
      return;
    }
    var entry = fwMap[version] || null;

    activeVersion = version;
    setText("result-version", version);
    $("result-empty").hidden = true;
    setResultDetailVisible(true);
    clearEl($("result-links"));

    if (entry) {
      var b = badge(entry.status);
      var existing = $("result-status");
      existing.parentNode.replaceChild(b, existing);
      b.id = "result-status";
      setText("result-chain", entry.chain);
      setText("result-notes", entry.notes);
      appendSourceLinks($("result-links"), entry.sources, true);
    } else {
      var unk = badge(STATUS_UNKNOWN);
      var old = $("result-status");
      old.parentNode.replaceChild(unk, old);
      unk.id = "result-status";
      setText("result-chain", "No entry for this FW.");
      setText("result-notes", version
        ? "Pick an exact version from the dropdown and press Check FW."
        : "Non-PS4 browser — pick FW manually.");
      appendSourceLinks($("result-links"), ["psdevwiki_ua", "webkitty", "psdevwiki_vuln"], false);
    }
    renderToolkit(version, entry);
  }

  /* ---------- Compatibility database ---------- */
  function renderDatabase() {
    if (!db) { return; }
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
        activateSection("home", true);
      });
      row.appendChild(btn);
      list.appendChild(row);
    }
    setText("db-count", shown + " / " + db.firmwares.length);
    $("db-loading").hidden = true;
  }

  /* ---------- Toolkit ---------- */
  function renderToolkit(version, entry) {
    setText("toolkit-title", version ? "LINKS FOR " + version : "Select a firmware first");
    setText("toolkit-firmware", version || "");
    var box = $("toolkit-sources");
    box.hidden = !version;
    if (entry && entry.status === STATUS_SUPPORTED) {
      appendSourceLinks(box, entry.sources, true);
    } else {
      clearEl(box);
      box.appendChild(makeEl("p", "muted", "No documented host for this FW:"));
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
      result.textContent = "Invalid IP or port.";
      return;
    }
    var url = "http://" + host + ":" + parseInt(port, 10) + "/";
    result.textContent = url;
    var a = makeEl("a", "link-item", "OPEN " + url);
    a.id = "open-payload-url";
    a.href = url;
    result.parentNode.appendChild(a);
  }

  function probeGoldhen() {
    var out = $("probe-result");
    out.textContent = "waiting...";
    var xhr = new XMLHttpRequest();
    var done = false;
    var timer = window.setTimeout(function () {
      if (!done) {
        done = true;
        if (xhr.abort) { xhr.abort(); }
        out.textContent = "No answer within 3s (blocked or not running).";
      }
    }, 3000);
    xhr.onreadystatechange = function () {
      if (done || xhr.readyState !== 4) { return; }
      done = true;
      window.clearTimeout(timer);
      if (xhr.status >= 200 && xhr.status < 400) {
        out.textContent = "HTTP " + xhr.status + ": " + (xhr.responseText || "").substring(0, 200);
      } else {
        out.textContent = "Failed or blocked (HTTP " + xhr.status + ").";
      }
    };
    try {
      xhr.open("GET", "http://127.0.0.1:9090/status", true);
      xhr.send(null);
    } catch (e) {
      done = true;
      window.clearTimeout(timer);
      out.textContent = "Blocked by browser: " + e.message;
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
        ? "Refreshed (" + event.data.count + " files)."
        : "Re-cache failed (" + event.data.error + ").");
      setText("cache-count", String(event.data.count));
    }
  }

  function sendSW(type) {
    var worker = (swRegistration && swRegistration.active)
      ? swRegistration.active
      : (navigator.serviceWorker && navigator.serviceWorker.controller);
    if (!worker || !worker.postMessage) {
      setText("cache-result", window.applicationCache
        ? "No SW; AppCache only. Load online once to cache."
        : "No offline cache in this browser.");
      return;
    }
    worker.postMessage({ type: type });
  }

  function appCacheStateName(status) {
    if (status === 1) { return "READY (APPCACHE)"; }
    if (status === 2) { return "CHECKING"; }
    if (status === 3) { return "DOWNLOADING"; }
    if (status === 4) { return "UPDATE READY"; }
    if (status === 5) { return "OBSOLETE"; }
    return "NONE";
  }

  function initAppCacheFallback() {
    var ac = window.applicationCache;
    setText("sw-status", "SW N/A");
    setText("cache-count", ac ? "AppCache" : "No offline cache");
    if (!ac) {
      setText("cache-result", "Serve with python serve.py for offline cache.");
      return;
    }
    setText("cache-result", appCacheStateName(ac.status) + " — load once online to cache.");
    ac.addEventListener("cached", function () {
      setText("cache-result", "Cached. Reopen the same URL with your PC off.");
    });
    ac.addEventListener("updateready", function () {
      setText("cache-result", "Update downloaded. Reload to use it.");
    });
    ac.addEventListener("error", function () {
      setText("cache-result", "AppCache failed. Serve with 'python serve.py'.");
    });
  }

  function initServiceWorker() {
    if (window.location.protocol === "file:") {
      setText("sw-status", "SW N/A");
      setText("cache-count", "No offline cache");
      setText("cache-result", "Serve with python serve.py for offline cache.");
      return;
    }
    if (!("serviceWorker" in navigator)) {
      initAppCacheFallback();
      return;
    }
    setText("sw-status", "SW checking…");
    setText("cache-count", "AppCache");
    navigator.serviceWorker.addEventListener("message", serviceWorkerMessageHandler);
    navigator.serviceWorker.register("./service-worker.js").then(function (reg) {
      swRegistration = reg;
      setText("sw-status", "REGISTERED");
      if (!reg.active && navigator.serviceWorker.ready) {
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
      setText("sw-status", "FAILED");
      setText("cache-result", err.message);
    });
  }

  /* ---------- UI tones (sine oscillators, no audio files) ---------- */
  var audioCtx = null;
  var soundEnabled = true;
  var lastFocusSound = 0;

  function updateSoundToggle() {
    setText("sound-toggle-btn", "SFX: " + (soundEnabled ? "ON" : "OFF"));
  }

  function getAudioContext() {
    if (audioCtx) { return audioCtx; }
    var Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) { return null; }
    try { audioCtx = new Ctor(); } catch (e) { audioCtx = null; }
    return audioCtx;
  }

  /* Focus: D5 = 587.33 Hz. Press: C5 = 523.25 Hz + G5 = 783.99 Hz. */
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
    } catch (e) {}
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
    } catch (e) {}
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
    if (!isPS4) { hideBootOverlay(); return; }
    var now = Date.now ? Date.now() : (new Date()).getTime();
    setTimeout(hideBootOverlay, Math.max(0, BOOT_MIN_MS - (now - bootStart)));
  }

  var DB_LOAD_ERROR = "Failed to load firmware.json — check connection or serve.py";

  function hideDatabaseError() {
    $("db-error").hidden = true;
    setText("db-error-msg", "");
    var retry = $("retry-db-btn");
    if (retry) { retry.parentNode.removeChild(retry); }
    setText("db-loading", "Loading database…");
    $("db-loading").hidden = false;
    setText("result-empty", isPS4 ? "Pick a firmware to check." : "Non-PS4 browser — pick FW manually");
    $("result-empty").hidden = false;
    setResultDetailVisible(false);
    if ($("fw-select").options.length) { $("fw-select").options[0].text = "Loading database…"; }
  }

  function loadDatabase() {
    hideDatabaseError();
    var xhr = new XMLHttpRequest();
    var timer = window.setTimeout(function () {
      if (xhr.abort) { xhr.abort(); }
      showDatabaseError(DB_LOAD_ERROR);
    }, 10000);
    xhr.onreadystatechange = function () {
      if (xhr.readyState !== 4) { return; }
      window.clearTimeout(timer);
      if (xhr.status === 200 || xhr.status === 0) {
        try {
          db = JSON.parse(xhr.responseText);
          sourceMap = db.sources || {};
          fwMap = {};
          for (var i = 0; i < db.firmwares.length; i++) {
            fwMap[db.firmwares[i].version] = db.firmwares[i];
          }
          setText("db-meta", db.firmwares.length + " FW · " + Object.keys(sourceMap).length + " sources · " + db.updated);
          populateSelector();
          renderDatabase();
          if (detection.version) { runSearch(); } else { renderToolkit("", null); }
          scheduleBootHide();
        } catch (e) {
          showDatabaseError("Couldn't parse firmware.json.");
        }
      } else {
        showDatabaseError(DB_LOAD_ERROR);
      }
    };
    try {
      xhr.open("GET", "./data/firmware.json", true);
      xhr.send(null);
    } catch (e) {
      window.clearTimeout(timer);
      showDatabaseError(DB_LOAD_ERROR);
    }
  }

  function showDatabaseError(msg) {
    scheduleBootHide();
    setText("db-error-msg", msg);
    var box = $("db-error");
    var retry = $("retry-db-btn");
    if (!retry) {
      retry = makeEl("button", "btn", "RETRY");
      retry.type = "button";
      retry.id = "retry-db-btn";
      retry.addEventListener("click", loadDatabase);
      box.appendChild(retry);
    }
    box.hidden = false;
    $("fw-select").disabled = true;
    if ($("fw-select").options.length) { $("fw-select").options[0].text = "Database unavailable"; }
    $("search-btn").disabled = true;
    setText("db-count", "unavailable");
    setText("db-loading", msg);
    $("db-loading").hidden = false;
    clearEl($("db-list"));
    setText("result-version", "DB ERROR");
    $("result-status").hidden = true;
    setResultDetailVisible(false);
    setText("result-empty", "Database unavailable — press RETRY.");
    $("result-empty").hidden = false;
    renderToolkit("", null);
  }

  /* ---------- Init ---------- */
  function init() {
    detection = detectFirmwareFromUA(navigator.userAgent);
    isPS4 = /PlayStation 4/.test(navigator.userAgent);
    var nonPS4Text = "Non-PS4 browser — pick FW manually";
    var detectedText = isPS4 ? (detection.version || "Pick manually") : "Non-PS4 (pick manually)";
    var methodText = isPS4
      ? (detection.version ? detection.method : "No FW in UA — pick manually")
      : nonPS4Text;
    detection.method = methodText;

    if (!isPS4) {
      document.body.className = (document.body.className ? document.body.className + " " : "") + "no-ps4";
      hideBootOverlay();
    }

    setText("detected-firmware", detectedText);
    setText("detection-method", methodText);
    setText("fw-detected-label", detectedText);
    setText("fw-detected-sub", methodText);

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
    if (start === "checker") { start = "home"; }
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
    displayStatus: displayStatus,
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
