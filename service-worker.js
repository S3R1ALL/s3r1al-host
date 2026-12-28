/* S3R1AL Host - caches interface files and firmware.json only */

var CACHE_NAME = "s3r1al-host-v14";
var PRECACHE = [
  "./",
  "./index.html",
  "./style.css",
  "./script.js",
  "./data/firmware.json",
  "./assets/s3r1al-logo.jpg",
  "./assets/s3r1al-bg.jpg",
  "./icons/icon-192.jpg",
  "./icons/icon-512.jpg",
  "./s3r1al.manifest"
];

function notifyClients(payload) {
  self.clients.matchAll({ includeUncontrolled: true }).then(function (clients) {
    for (var i = 0; i < clients.length; i++) {
      clients[i].postMessage(payload);
    }
  });
}

function cacheStatus() {
  caches.open(CACHE_NAME).then(function (cache) {
    return cache.keys().then(function (keys) {
      notifyClients({ type: "CACHE_STATUS", active: true, cache: CACHE_NAME, count: keys.length });
    });
  });
}

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME).then(function (cache) {
      return Promise.all(PRECACHE.map(function (path) {
        return fetch(path, { cache: "no-cache" }).then(function (res) {
          if (!res || !res.ok) { throw new Error(path + " (HTTP " + (res ? res.status : 0) + ")"); }
          return cache.put(path, res.clone());
        });
      }));
    }).then(function () {
      return self.skipWaiting();
    })
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys().then(function (names) {
      return Promise.all(names.map(function (name) {
        if (name.indexOf("s3r1al-host-") === 0 && name !== CACHE_NAME) {
          return caches.delete(name);
        }
        return null;
      }));
    }).then(function () {
      return self.clients.claim();
    }).then(function () {
      cacheStatus();
    })
  );
});

self.addEventListener("fetch", function (event) {
  var req = event.request;
  if (req.method !== "GET") { return; }
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) { return; }

  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req).then(function (response) {
        if (response && response.ok) {
          var copy = response.clone();
          caches.open(CACHE_NAME).then(function (cache) { cache.put("./index.html", copy); });
          return response;
        }
        return caches.match("./index.html").then(function (cached) {
          return cached || caches.match("./") || response;
        });
      }).catch(function () {
        return caches.match("./index.html").then(function (cached) {
          return cached || caches.match("./");
        });
      })
    );
    return;
  }

  event.respondWith(
    caches.match(req).then(function (cached) {
      if (cached) { return cached; }
      return fetch(req).then(function (response) {
        if (response && response.ok) {
          var copy = response.clone();
          caches.open(CACHE_NAME).then(function (cache) { cache.put(req, copy); });
        }
        return response;
      });
    })
  );
});

self.addEventListener("message", function (event) {
  var data = event.data || {};
  if (data.type === "GET_CACHE_STATUS") {
    cacheStatus();
  } else if (data.type === "UPDATE_CACHE") {
    event.waitUntil(
      caches.open(CACHE_NAME).then(function (cache) {
        return Promise.all(PRECACHE.map(function (path) {
          return fetch(path, { cache: "no-cache" }).then(function (res) {
            if (!res || !res.ok) { throw new Error(path + " (HTTP " + (res ? res.status : 0) + ")"); }
            return cache.put(path, res.clone());
          });
        })).then(function () {
          return cache.keys();
        }).then(function (keys) {
          notifyClients({ type: "CACHE_UPDATED", ok: true, count: keys.length });
        }).catch(function (err) {
          caches.open(CACHE_NAME).then(function (cache) {
            return cache.keys();
          }).then(function (keys) {
            notifyClients({ type: "CACHE_UPDATED", ok: false, error: err.message, count: keys.length });
          });
        });
      })
    );
  }
});
