"use client";
import { signOut } from "@/lib/device";

export function SignOut() {
  return (
    <button onClick={() => signOut()} className="ml-auto whitespace-nowrap underline">
      Sign out
    </button>
  );
}
