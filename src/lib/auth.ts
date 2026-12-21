import { cookies } from "next/headers";
import { SESSION_COOKIE_NAME, verifySessionToken } from "./sessionToken";

/**
 * Returns the authenticated user ID from the signed session cookie, or null if signed out.
 * Structured so multi-user accounts can be added later without changing callers.
 */
export async function getCurrentUserId(): Promise<string | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const payload = await verifySessionToken(token);
  return payload?.userId ?? null;
}

export async function isAuthenticated(): Promise<boolean> {
  return (await getCurrentUserId()) !== null;
}
