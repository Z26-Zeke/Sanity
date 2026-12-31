const version = "sanity-shell-bcc85c500b38888c159e";
const files = [
  "/Sanity/",
  "/Sanity/app.js",
  "/Sanity/icon-192.png",
  "/Sanity/icon-512.png",
  "/Sanity/manifest.webmanifest",
];
self.addEventListener("install", (event) =>
  event.waitUntil(
    caches
      .open(version)
      .then((cache) =>
        cache.addAll(
          files.map(
            (path) =>
              new Request(path, { cache: "reload", credentials: "omit" }),
          ),
        ),
      )
      .then(() => self.skipWaiting()),
  ),
);
self.addEventListener("activate", (event) =>
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith("sanity-shell-") && k !== version)
            .map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  ),
);
self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (
    request.method !== "GET" ||
    url.origin !== location.origin ||
    url.search ||
    request.headers.has("authorization") ||
    !files.includes(url.pathname)
  )
    return;
  event.respondWith(
    caches
      .open(version)
      .then(async (cache) => (await cache.match(request)) || fetch(request)),
  );
});
