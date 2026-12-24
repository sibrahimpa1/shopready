/** Where the app is mounted. Empty on its own server; the static demo lives under a folder. */
export const at = (path: string) => (process.env.NEXT_PUBLIC_BASE_PATH ?? "") + path;
