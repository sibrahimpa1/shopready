// The demo without signal. The page itself always comes from the network first, so an update shows on the next load.
// Other projects share this origin: only touch what is ours.
const VERSION = "__VERSION__";
const FILES = __FILES__;
const PREFIX = "shopready-demo-";
const CACHE = PREFIX + VERSION;
const SCOPE = new URL(self.registration.scope).pathname;

self.addEventListener("install", (event) => {
  self.skipWaiting();
  // The page may change without its files changing, so past the browser's own cache for that one.
  event.waitUntil(caches.open(CACHE).then((c) => Promise.all([c.add(new Request(SCOPE, { cache: "no-cache" })), c.addAll(FILES)])));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith(PREFIX) && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== self.location.origin || !url.pathname.startsWith(SCOPE)) return;
  // Every address is the same page.
  if (req.mode === "navigate") event.respondWith(fetch(SCOPE, { cache: "no-cache" }).catch(() => ours(SCOPE)));
  // File names carry a hash of what is in them.
  else if (url.pathname.startsWith(SCOPE + "assets/")) event.respondWith(ours(url.pathname).then((hit) => (hit.type === "error" ? fetch(req) : hit)));
});

const ours = async (path) => (await (await caches.open(CACHE)).match(path)) ?? Response.error();
