import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getSiteUrl } from "@/lib/env/public";

/**
 * Signs the user out. POST only, so a link or an image on another site cannot log a user out.
 * Sign-out failure still ends at the login page, with the session cookies cleared where possible.
 */
export async function POST() {
  const siteUrl = getSiteUrl();
  try {
    const supabase = await createServerSupabaseClient();
    const { error } = await supabase.auth.signOut();
    if (error) console.error("signout_failed", { code: error.code ?? "unknown" });
  } catch (error) {
    console.error("signout_unavailable", { code: error instanceof Error ? error.name : "unknown" });
  }
  return NextResponse.redirect(new URL("/login", siteUrl), { status: 303 });
}
