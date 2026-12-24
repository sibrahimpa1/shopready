/** Puts the demo's database under src/lib/db.ts. The demo's crypto comes in through the alias in vitest.config.ts. */
import { DatabaseSync, loadEngine } from "../../demo/engine";

await loadEngine();
const builtin = process.getBuiltinModule;
process.getBuiltinModule = ((id: string) => (id === "node:sqlite" ? { DatabaseSync } : builtin(id))) as typeof builtin;
process.env.SHOPREADY_TEST_ENGINE = "demo";
