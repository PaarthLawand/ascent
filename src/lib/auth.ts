/**
 * Auth-ready user context helper.
 * Single-user mode returns null (or a default local user id).
 * When authentication is added later, replace this with session lookup.
 */
export function getCurrentUserId(): string | null {
  return null;
}
