/** Builds the static demo into demo-dist/, ready for GitHub Pages under /shopready/. Run: npm run demo */
import { createHash } from "node:crypto";
import { copyFileSync, globSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { build } from "vite";
import { lessons } from "../src/content/lessons";

const root = path.resolve(import.meta.dirname, "..");
const out = path.join(root, "demo-dist");
const base = "/shopready/";
await build({ configFile: path.join(root, "demo/vite.config.ts") });

// One copy of the page per address, so every link opens and reloads. 404.html catches the rest.
const wasm = globSync("assets/*.wasm", { cwd: out })[0];
const html = readFileSync(path.join(out, "index.html"), "utf8").replace("<script", () => `<link rel="preload" as="fetch" type="application/wasm" crossorigin href="${base}${wasm}">\n    <script`);
writeFileSync(path.join(out, "index.html"), html);
const pages = globSync("**/page.tsx", { cwd: path.join(root, "src/app") }).map((f) => path.dirname(f));
for (const p of pages.flatMap((p) => (p.includes("[id]") ? lessons.map((l) => p.replace("[id]", l.id)) : [p]))) {
  mkdirSync(path.join(out, p), { recursive: true });
  writeFileSync(path.join(out, p, "index.html"), html);
}
writeFileSync(path.join(out, "404.html"), html);

copyFileSync(path.join(root, "public/icon.svg"), path.join(out, "icon.svg"));
const manifest = JSON.parse(readFileSync(path.join(root, "public/manifest.webmanifest"), "utf8"));
manifest.start_url = `${base}learn/`;
manifest.icons = manifest.icons.map((i: { src: string }) => ({ ...i, src: base + i.src.slice(1) }));
writeFileSync(path.join(out, "manifest.webmanifest"), JSON.stringify(manifest));

// Older font files are only for browsers that can't run the rest of the demo.
const files = globSync("assets/*", { cwd: out }).filter((f) => !f.endsWith(".woff")).sort().map((f) => base + f);
const version = createHash("sha256").update(html).update(files.join()).digest("hex").slice(0, 12);
const sw = readFileSync(path.join(root, "demo/sw.js"), "utf8");
writeFileSync(path.join(out, "sw.js"), sw.replace("__VERSION__", () => version).replace("__FILES__", () => JSON.stringify(files)));
console.log(`demo-dist: ${files.length} files, version ${version}`);
