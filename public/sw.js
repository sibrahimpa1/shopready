// Keeps the learner app usable when the shop has no signal.
// Only learner pages are stored. Instructor pages and API answers never are.
const PAGES = "shopready-pages-v3"; // one person's pages: cleared when someone else signs in
const ASSETS = "shopready-assets-v3";
const PRECACHE = [
  "/learn",
  "/learn/ask",
  "/learn/lesson/E1",
  "/learn/lesson/E2",
  "/learn/lesson/P1",
  "/learn/lesson/P2",
  "/learn/practice/switch-loop",
  "/learn/practice/sink-drain",
];

const forLearners = (url) => url.pathname === "/learn" || url.pathname.startsWith("/learn/");

self.addEventListener("install", () => self.skipWaiting());

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== PAGES && k !== ASSETS).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// A learner page asks for this once it is open: every page, plus the scripts and
// styles it references, so practice works offline and not just reading.
async function precache() {
  const pages = await caches.open(PAGES);
  const assets = await caches.open(ASSETS);
  const wanted = new Set(["/icon.svg"]);
  await Promise.allSettled(
    PRECACHE.map(async (u) => {
      const res = await fetch(u, { cache: "reload" });
      if (!res.ok || res.redirected) return;
      await pages.put(u, res.clone());
      for (const m of (await res.text()).matchAll(/\/_next\/static\/[^"'\\\s)]+/g)) wanted.add(m[0]);
    }),
  );
  await Promise.allSettled([...wanted].map(async (a) => (await assets.match(a)) || assets.add(a)));
}

self.addEventListener("message", (event) => {
  if (event.data?.type === "save-pages") event.waitUntil(precache());
  if (event.data?.type === "save-assets")
    event.waitUntil(caches.open(ASSETS).then((c) => Promise.allSettled(event.data.urls.map((u) => c.add(u)))));
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== self.location.origin) return;

  if (url.pathname.startsWith("/_next/static/") || url.pathname === "/icon.svg") {
    event.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((res) => keep(ASSETS, req, res))));
    return;
  }
  if (req.mode === "navigate" && forLearners(url)) {
    event.respondWith(
      fetch(req)
        .then((res) => (res.redirected ? res : keep(PAGES, url.pathname, res)))
        .catch(async () => (await caches.match(url.pathname)) || (await caches.match("/learn")) || Response.error()),
    );
  }
});

function keep(cache, key, res) {
  if (res.ok) {
    const copy = res.clone();
    caches.open(cache).then((c) => c.put(key, copy));
  }
  return res;
}
