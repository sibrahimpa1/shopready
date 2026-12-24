import type { Session } from "./api";

const KEY = "shopready-demo.session";
let kept: string | null = null;

/** Per tab, so an instructor and a learner can be open side by side. */
export const session: Session = {
  read() {
    try {
      return sessionStorage.getItem(KEY);
    } catch {
      return kept;
    }
  },
  write(token) {
    kept = token;
    try {
      sessionStorage.setItem(KEY, token);
    } catch {
      /* storage blocked: lasts until the page reloads */
    }
  },
};
