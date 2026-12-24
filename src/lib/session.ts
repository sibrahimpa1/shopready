/** The signed-in person, for server components. */
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { Role, User } from "@/content/roster";
import { COOKIE, userFromToken } from "./auth";

export async function currentUser(): Promise<User | null> {
  return userFromToken((await cookies()).get(COOKIE)?.value);
}

/** Wrong person for this page: back to the sign-in sheet, which says who can open it. */
export async function requireRole(role: Role): Promise<User> {
  const user = await currentUser();
  if (user?.role === role) return user;
  redirect(`/?need=${role}`);
}
