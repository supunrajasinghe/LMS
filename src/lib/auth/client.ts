"use client";
/** Browser-side auth: sign-out only; sign-in/up go through server actions. */
import { createAuthClient } from "better-auth/react";

export const authClient = createAuthClient();

/** Signs out and reloads so nothing private stays on screen. */
export async function signOut(redirectTo = "/"): Promise<void> {
  await authClient.signOut();
  window.location.assign(redirectTo);
}
