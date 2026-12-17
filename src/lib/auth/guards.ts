import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import {
  decideAccess,
  destinationForProfile,
  redirectForDenial,
  type AccessArea,
  type AccountState,
  type ProfileState,
} from "@/lib/permissions/access";

export type AccountSnapshot = {
  state: AccountState;
  userId: string | null;
  fullName: string | null;
  email: string | null;
};

/**
 * Current account, read once per request. getUser() verifies the session with
 * the Auth server, and the profile query runs as the user, so RLS applies.
 * Throws on a database failure. Layouts show the error boundary for that case.
 */
export const getAccountSnapshot = cache(async (): Promise<AccountSnapshot> => {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      state: { signedIn: false, emailVerified: false, profile: null },
      userId: null,
      fullName: null,
      email: null,
    };
  }

  const { data: row, error } = await supabase
    .from("profiles")
    .select("platform_role, primary_role, onboarded_at, full_name")
    .eq("id", user.id)
    .maybeSingle();

  if (error) {
    console.error("profile_read_failed", { code: error.code ?? "unknown" });
    throw new Error("Could not load your profile.");
  }

  const profile: ProfileState | null = row
    ? {
        platformRole: row.platform_role,
        primaryRole: row.primary_role,
        onboarded: row.onboarded_at !== null,
      }
    : null;

  return {
    state: {
      signedIn: true,
      emailVerified: Boolean(user.email_confirmed_at),
      profile,
    },
    userId: user.id,
    fullName: row?.full_name ?? null,
    email: user.email ?? null,
  };
});

/**
 * For onboarding: needs a signed-in, email-verified user. Does not require onboarding,
 * because onboarding is the page that completes it. Redirects otherwise.
 */
export async function requireVerifiedSession(): Promise<AccountSnapshot> {
  const snapshot = await getAccountSnapshot();
  if (!snapshot.state.signedIn) redirect("/login");
  if (!snapshot.state.emailVerified) redirect("/verify-email");
  return snapshot;
}

/**
 * For public auth pages (login, register). Sends a visitor who already has a
 * verified session to their destination. Skips the Supabase call when no session cookie exists.
 */
export async function redirectSignedInVisitor(): Promise<void> {
  const cookieStore = await cookies();
  const hasSessionCookie = cookieStore
    .getAll()
    .some((cookie) => cookie.name.startsWith("sb-") && cookie.name.includes("auth-token"));
  if (!hasSessionCookie) return;

  let snapshot: AccountSnapshot;
  try {
    snapshot = await getAccountSnapshot();
  } catch {
    // Render the public page. The error is already logged by the snapshot reader.
    return;
  }

  if (!snapshot.state.signedIn) return;
  if (!snapshot.state.emailVerified) redirect("/verify-email");
  if (snapshot.state.profile) redirect(destinationForProfile(snapshot.state.profile));
}

export type AccessResult =
  | { ok: true; snapshot: AccountSnapshot & { profile: ProfileState } }
  | { ok: false; reason: "profile_missing" };

/**
 * Server-side gate for a protected layout. Redirects when access is denied.
 * Returns `profile_missing` as a value, so the layout can render an error state.
 * Redirecting from a loop would hide the cause.
 */
export async function requireAccess(area: AccessArea): Promise<AccessResult> {
  const snapshot = await getAccountSnapshot();
  const decision = decideAccess(area, snapshot.state);

  if (!decision.allowed) {
    const target = redirectForDenial(decision.reason);
    if (target) redirect(target);
    return { ok: false, reason: "profile_missing" };
  }

  if (!snapshot.state.profile) {
    return { ok: false, reason: "profile_missing" };
  }

  return { ok: true, snapshot: { ...snapshot, profile: snapshot.state.profile } };
}
