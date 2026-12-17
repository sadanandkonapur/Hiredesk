import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { getPublicSupabaseEnv } from "@/lib/env/public";

/**
 * Server client for Server Components, Server Actions and Route Handlers.
 * It acts as the signed-in user, so RLS applies to every query it makes.
 *
 * Use `supabase.auth.getUser()` or `getClaims()` to identify the user.
 * Never trust `getSession()` on the server: it reads the cookie without verifying it.
 */
export async function createServerSupabaseClient() {
  // Read cookies before validating env. Reading cookies marks the route as dynamic,
  // so a user's session is never prerendered into a shared static page.
  const cookieStore = await cookies();
  const { url, publishableKey } = getPublicSupabaseEnv();

  return createServerClient(url, publishableKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options);
          }
        } catch {
          // Server Components cannot write cookies. The proxy refreshes the session
          // on the next request, so this failure is expected and safe to ignore.
        }
      },
    },
  });
}
