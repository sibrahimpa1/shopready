import { DatabaseSync } from "./engine";

/** What db.ts, auth.ts and ai.ts read from Node. No settings means the demo's defaults: open sign-in, no model. */
(globalThis as Record<string, unknown>).process = {
  env: {},
  cwd: () => "",
  getBuiltinModule: () => ({ DatabaseSync }),
};
