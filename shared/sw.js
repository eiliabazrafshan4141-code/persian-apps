/* Shared install/fetch handler. Each app calls precacheApp("folder-id"). */
var APP_VERSION = "v1";

function precacheApp(id) {
  var NAME = id + "-" + APP_VERSION;
  var PREFIX = id + "-";
  var ASSETS = [
    "./",
    "./index.html",
    "./app.css",
    "./app.js",
    "./manifest.json",
    "./icon-180.png",
    "./icon-192.png",
    "./icon-512.png",
    "../shared/base.css",
    "../shared/jalali.js",
    "../shared/domain.js",
    "../shared/ui.js",
    "../shared/vendor/jalaali.js",
    "../shared/fonts/Vazirmatn-Regular.woff2",
    "../shared/fonts/Vazirmatn-Bold.woff2"
  ];

  self.addEventListener("install", function (event) {
    event.waitUntil(
      caches.open(NAME).then(function (cache) {
        return cache.addAll(ASSETS);
      }).then(function () {
        return self.skipWaiting();
      })
    );
  });

  self.addEventListener("activate", function (event) {
    event.waitUntil(
      caches.keys().then(function (keys) {
        return Promise.all(keys.filter(function (key) {
          return key.indexOf(PREFIX) === 0 && key !== NAME;
        }).map(function (key) {
          return caches.delete(key);
        }));
      }).then(function () {
        return self.clients.claim();
      })
    );
  });

  self.addEventListener("fetch", function (event) {
    var req = event.request;
    if (req.method !== "GET") return;
    var url;
    try { url = new URL(req.url); } catch (e) { return; }
    if (url.origin !== self.location.origin) return;
    event.respondWith(fromCacheOrNetwork(NAME, req));
  });
}

function fromCacheOrNetwork(name, req) {
  return caches.open(name).then(function (cache) {
    if (req.mode === "navigate") {
      return fetch(req).then(function (res) {
        if (res && res.ok) cache.put(req, res.clone());
        return res;
      }).catch(function () {
        return cache.match(req).then(function (hit) {
          if (hit) return hit;
          return cache.match("./index.html").then(function (indexHit) {
            if (indexHit) return indexHit;
            return cache.match("./").then(function (rootHit) {
              return rootHit || new Response("آفلاین", {
                status: 503,
                headers: { "Content-Type": "text/plain; charset=utf-8" }
              });
            });
          });
        });
      });
    }
    return cache.match(req).then(function (cached) {
      var network = fetch(req).then(function (res) {
        if (res && res.ok) cache.put(req, res.clone());
        return res;
      }).catch(function () {
        return cached;
      });
      return cached || network;
    });
  });
}
