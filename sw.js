"use strict";

// Progresja — offline shell. Data (data.json) and page navigations are
// network-first so a fresh report always wins when there is coverage;
// the cached copy is only a fallback for the gym basement.
const CACHE = "progresja-v4";
const SHELL = [
  "./",
  "./index.html",
  "./manifest.json",
  "./icon.svg",
  "./icon-180.png",
  "./icon-192.png",
  "./icon-512.png",
  "./data.json",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(SHELL)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== "GET" || url.origin !== self.location.origin) return;

  const networkFirst =
    event.request.mode === "navigate" || url.pathname.endsWith("/data.json");

  if (networkFirst) {
    event.respondWith(
      fetch(event.request)
        .then((response) => {
          const copy = response.clone();
          // Cache under the plain path so the ?t= cache-buster on data.json
          // still leaves an offline copy behind.
          const key = url.pathname.endsWith("/data.json") ? "./data.json" : "./index.html";
          caches.open(CACHE).then((cache) => cache.put(key, copy));
          return response;
        })
        .catch(() =>
          caches.match(url.pathname.endsWith("/data.json") ? "./data.json" : "./index.html")
        )
    );
    return;
  }

  event.respondWith(
    caches.match(event.request).then((cached) => cached || fetch(event.request))
  );
});
