/**
 * Phones get shared in a shop: the last person's pages go when someone signs out or in.
 * Unsent work stays, filed under its owner, and is sent the next time they sign in.
 */
import { at } from "./base";

export async function forgetDevice(): Promise<void> {
  try {
    for (const k of Object.keys(localStorage)) if (k.startsWith("shopready.") && !k.startsWith("shopready.outbox.")) localStorage.removeItem(k);
  } catch {
    /* storage blocked: nothing was kept */
  }
  if ("caches" in window) for (const k of await caches.keys()) if (k.startsWith("shopready-pages")) await caches.delete(k);
}

export async function signOut(): Promise<void> {
  await fetch("/api/session", { method: "DELETE" }).catch(() => {});
  await forgetDevice();
  location.assign(at("/"));
}
