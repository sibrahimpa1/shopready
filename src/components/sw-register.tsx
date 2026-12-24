"use client";
import { useEffect } from "react";

/** Learner pages only: keep the app on the phone for when the signal drops. */
export function SwRegister() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    navigator.serviceWorker
      .register("/sw.js")
      .then(async () => {
        const reg = await navigator.serviceWorker.ready;
        const urls = performance
          .getEntriesByType("resource")
          .map((e) => e.name)
          .filter((u) => u.startsWith(location.origin) && u.includes("/_next/static/"));
        reg.active?.postMessage({ type: "save-assets", urls });
        reg.active?.postMessage({ type: "save-pages" });
      })
      .catch(() => {});
  }, []);
  return null;
}
