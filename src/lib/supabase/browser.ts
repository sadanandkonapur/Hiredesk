import { createBrowserClient } from "@supabase/ssr";
import { getPublicSupabaseEnv } from "@/lib/env/public";

/**
 * Browser client for Client Components. Uses only the publishable key.
 * Authorization comes from RLS, not from anything this client decides.
 */
export function createBrowserSupabaseClient() {
  const { url, publishableKey } = getPublicSupabaseEnv();
  return createBrowserClient(url, publishableKey);
}
