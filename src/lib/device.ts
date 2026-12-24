/** Phones get shared in a shop: nothing of the last person may stay behind when someone else signs in. */
export async function forgetDevice(): Promise<void> {
  try {
    for (const k of Object.keys(localStorage)) if (k.startsWith("shopready.")) localStorage.removeItem(k);
  } catch {
    /* storage blocked: nothing was kept */
  }
  if ("caches" in window) for (const k of await caches.keys()) if (k.startsWith("shopready-pages")) await caches.delete(k);
}

export async function signOut(): Promise<void> {
  await fetch("/api/session", { method: "DELETE" });
  await forgetDevice();
  location.assign("/");
}
