import { COOKIE } from "@/lib/auth";
import { session } from "../session";

export const cookies = async () => ({
  get: (name: string) => {
    const value = name === COOKIE ? session.read() : null;
    return value ? { name, value } : undefined;
  },
});
