/** db.ts makes a folder and joins a path before it opens the database. In the browser there is neither. */
export default {
  mkdirSync: () => undefined,
  join: (...parts: string[]) => parts.join("/"),
  dirname: (p: string) => p,
};
