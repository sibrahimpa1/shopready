// ShopReady service worker: keeps lessons and practice pages usable when the
// shop has no signal. Pages and lesson data: network first, cache fallback.
// Built assets: cache first. Tutor questions still need a connection.
const CACHE = "shopready-v2";
const PRECACHE = [
  "/learn",
  "/learn/lesson/E1",
  "/learn/lesson/E2",
  "/learn/lesson/P1",
  "/learn/lesson/P2",
  "/learn/practice/switch-loop",
  "/learn/practice/sink-drain",
  "/learn/ask",
  "/api/lessons",
  "/icon.svg",
];

self.addEventListener("install", (event) => {
  event.waitUntil(precache());
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  );
});

// Cache each page AND the JS/CSS chunks it references, so the practice
// tasks are interactive offline, not just readable.
async function precache() {
  const c = await caches.open(CACHE);
  const assets = new Set();
  await Promise.allSettled(
    PRECACHE.map(async (u) => {
      const res = await fetch(u, { cache: "reload" });
      if (!res.ok) return;
      await c.put(u, res.clone());
      if ((res.headers.get("content-type") || "").includes("text/html")) {
        const html = await res.text();
        for (const m of html.matchAll(/\/_next\/static\/[^"'\\\s)]+/g)) assets.add(m[0]);
      }
    }),
  );
  await Promise.allSettled([...assets].map((a) => c.add(a)));
}

// The page sends the asset URLs it loaded so they are available offline too.
self.addEventListener("message", (event) => {
  if (event.data?.type === "cache-urls") {
    caches.open(CACHE).then((c) => Promise.allSettled(event.data.urls.map((u) => c.add(u))));
  }
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  if (url.pathname.startsWith("/_next/static/") || url.pathname === "/icon.svg") {
    event.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((res) => put(req, res))));
    return;
  }
  const isPage = req.mode === "navigate";
  const isLessonData = url.pathname === "/api/lessons";
  if (isPage || isLessonData) {
    event.respondWith(
      fetch(req)
        .then((res) => put(req, res))
        .catch(() => caches.match(req, { ignoreSearch: true }).then((hit) => hit || caches.match("/learn"))),
    );
  }
});

function put(req, res) {
  if (res.ok) {
    const copy = res.clone();
    caches.open(CACHE).then((c) => c.put(req, copy));
  }
  return res;
}
