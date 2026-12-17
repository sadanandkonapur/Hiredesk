import "server-only";

/**
 * Server-only configuration. Importing this module from a Client Component
 * fails the build, which is the guard that keeps the service-role key out of the browser.
 */

/** Service-role key for admin operations: writing audit logs, changing platform roles, seeding test users. */
export function getServiceRoleKey(): string {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key || key.trim().length === 0) {
    throw new Error(
      "SUPABASE_SERVICE_ROLE_KEY is missing. It is server-only and must not use the NEXT_PUBLIC_ prefix.",
    );
  }
  return key.trim();
}
