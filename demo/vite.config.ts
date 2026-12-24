import { createHash } from "node:crypto";
import { globSync, readFileSync } from "node:fs";
import path from "node:path";
import { defineConfig } from "vite";

const root = path.resolve(import.meta.dirname, "..");
const demo = (f: string) => path.join(root, "demo", f);

/** Saved demo data from before a change to the seed or the tables is dropped instead of mixed in. */
function dataFingerprint(): string {
  const h = createHash("sha256");
  for (const f of ["src/lib/migrations.ts", ...globSync("src/lib/seed*.ts", { cwd: root }), ...globSync("src/content/*.ts", { cwd: root })].sort()) h.update(readFileSync(path.join(root, f)));
  return h.digest("hex").slice(0, 12);
}

export const alias = [
  { find: /^(\.|@\/lib)\/ai$/, replacement: demo("shims/ai.ts") },
  { find: "@", replacement: path.join(root, "src") },
  { find: "node:crypto", replacement: demo("shims/crypto.ts") },
];

export default defineConfig({
  root: path.join(root, "demo"),
  base: "/shopready/",
  publicDir: false,
  logLevel: "warn",
  resolve: {
    alias: [
      ...alias,
      { find: /^node:(fs|path)$/, replacement: demo("shims/files.ts") },
      { find: "next/link", replacement: demo("shims/link.tsx") },
      { find: "next/navigation", replacement: demo("shims/navigation.ts") },
      { find: "next/headers", replacement: demo("shims/headers.ts") },
    ],
  },
  define: {
    "process.env.NEXT_PUBLIC_BASE_PATH": JSON.stringify("/shopready"),
    __DEMO_DATA__: JSON.stringify(dataFingerprint()),
  },
  build: {
    outDir: path.join(root, "demo-dist"),
    emptyOutDir: true,
    sourcemap: false,
    target: "es2022",
    modulePreload: { polyfill: false },
    assetsInlineLimit: 0,
    chunkSizeWarningLimit: 700,
    // "use client" means nothing here: every component is one.
    rolldownOptions: { onwarn: (w, warn) => w.code !== "MODULE_LEVEL_DIRECTIVE" && warn(w) },
  },
});
