import "./process";
import { createRoot } from "react-dom/client";
import wasm from "sql.js/dist/sql-wasm-browser.wasm?url";
import { standIn } from "./api";
import { loadEngine } from "./engine";
import { App, start, useRouter } from "./router";
import { session } from "./session";
import { onOtherTab, withStore } from "./store";

const server = standIn(import.meta.glob("../src/app/api/**/route.ts"), session, location.origin);
const network = window.fetch.bind(window);
window.fetch = async (input, init) => {
  if (typeof input !== "string" || !input.startsWith("/api/")) return network(input, init);
  // No signal means no server, here too: practice waits on the phone and goes out later.
  if (!navigator.onLine) throw new TypeError("Failed to fetch");
  return withStore(() => server(input, init));
};

// A page left open across an update asks for files that are gone: load the new version.
addEventListener("vite:preloadError", (e) => {
  const last = Number(sessionStorage.getItem("shopready-demo.reloaded") ?? 0);
  if (Date.now() - last < 10_000) return;
  e.preventDefault();
  sessionStorage.setItem("shopready-demo.reloaded", String(Date.now()));
  location.reload();
});

await loadEngine(() => wasm);
createRoot(document.getElementById("root")!).render(<App />);
await start();
const { refresh } = useRouter();
onOtherTab(refresh);
