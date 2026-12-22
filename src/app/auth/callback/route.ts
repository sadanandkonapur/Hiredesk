import { NextResponse, type NextRequest } from "next/server";
import { safeNextPath } from "@/lib/auth/redirects";
import { getSiteUrl } from "@/lib/env/public";
import { createServerSupabaseClient } from "@/lib/supabase/server";

/** Reads the session cookie for every request. Never prerendered or cached. */
export const dynamic = "force-dynamic";

/**
 * Receives the email link (confirmation, password reset). Exchanges the one-time
 * PKCE code for a session, then sends the user to `next`. `next` is validated
 * as a same-site path, so it cannot send the user to another site.
 */
export async function GET(request: NextRequest) {
  const siteUrl = getSiteUrl();
  const code = request.nextUrl.searchParams.get("code");
  const next = safeNextPath(request.nextUrl.searchParams.get("next"), "/dashboard");

  if (!code) {
    return NextResponse.redirect(new URL("/login?error=link", siteUrl));
  }

  const supabase = await createServerSupabaseClient();
  const flowId = request.nextUrl.searchParams.get("sb_flow_id");
  const { error } = await supabase.auth.exchangeCodeForSession(code, flowId ? { flowId } : undefined);

  if (error) {
    console.error(JSON.stringify({ event: "auth_callback_failed", code: error.code ?? error.name }));
    return NextResponse.redirect(new URL("/login?error=link", siteUrl));
  }

  return NextResponse.redirect(new URL(next, siteUrl));
}
