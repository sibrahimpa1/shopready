import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";
import { alias } from "./demo/vite.config.ts";

const src = { find: "@", replacement: fileURLToPath(new URL("./src", import.meta.url)) };

/** Every test runs twice: on Node as the server does, and on what stands in for Node in the static demo. */
export default defineConfig({
  test: {
    projects: [
      { resolve: { alias: [src] }, test: { name: "server", environment: "node", include: ["tests/**/*.test.ts"] } },
      { resolve: { alias }, test: { name: "demo", environment: "node", include: ["tests/**/*.test.ts"], setupFiles: ["tests/helpers/demo.ts"] } },
    ],
  },
});
