import "server-only";
import { createClient } from "@supabase/supabase-js";
import { getServiceRoleKey } from "@/lib/env/server";
import { getPublicSupabaseEnv } from "@/lib/env/public";

/**
 * Service-role client. It bypasses RLS.
 *
 * Use only for operations no user session may perform: appending audit events,
 * writing consent records at signup, changing platform_role, seeding test users.
 * Every call site must check authorization itself before using it.
 * Never log its results wholesale, and never return raw rows to the browser.
 */
export function createAdminSupabaseClient() {
  const { url } = getPublicSupabaseEnv();
  return createClient(url, getServiceRoleKey(), {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}
