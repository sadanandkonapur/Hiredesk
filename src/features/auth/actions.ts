"use server";

import type { z } from "zod";
import { destinationForProfile, type ProfileState } from "@/lib/permissions/access";
import { getSiteUrl } from "@/lib/env/public";
import { safeNextPath } from "@/lib/auth/redirects";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { recordAuditEvent } from "@/services/audit";
import { ensureProfileForAuthUser } from "@/services/profile";
import { PRIVACY_NOTICE_VERSION } from "@/config/legal";
import {
  forgotPasswordSchema,
  loginSchema,
  onboardingSchema,
  registerSchema,
  resendVerificationSchema,
  resetPasswordSchema,
} from "@/lib/validations/auth";

/**
 * Server Actions for authentication. Each action:
 * 1. parses its input with the shared Zod schema (client input is untrusted),
 * 2. runs as the signed-in user through the server client, so RLS applies,
 * 3. returns a neutral message wherever a response could reveal whether an account exists,
 * 4. logs error codes only, never emails, passwords or tokens.
 */

export type ActionResult =
  | { status: "ok"; message: string; redirectTo?: string }
  | { status: "error"; message: string; fieldErrors?: Record<string, string>; retryAfterSeconds?: number };

const GENERIC_ERROR = "Something went wrong. Try again.";
const CHECK_EMAIL = {
  status: "ok",
  message: "Check your email to confirm your address. Then return here to log in.",
  redirectTo: "/verify-email",
} as const;
const UNAVAILABLE = "This service is not available right now. Try again later.";
const NEUTRAL_RESET =
  "If an account exists for that email, check your inbox and spam folder for reset instructions. Delivery may be delayed.";
const NEUTRAL_RESEND =
  "If that address needs confirmation, check your inbox and spam folder for the latest link. Delivery may be delayed.";

function fieldErrorsFrom(error: z.ZodError): Record<string, string> {
  const fieldErrors: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    if (!fieldErrors[key]) fieldErrors[key] = issue.message;
  }
  return fieldErrors;
}

function invalidInput(error: z.ZodError): ActionResult {
  return {
    status: "error",
    message: "Check the highlighted fields.",
    fieldErrors: fieldErrorsFrom(error),
  };
}

function authAttempt() {
  let retryAfterSeconds = 60;
  const client = createServerSupabaseClient({
    onAuthRateLimit(header) {
      if (!header) return;
      const seconds = /^\d+$/.test(header)
        ? Number(header)
        : Math.ceil((Date.parse(header) - Date.now()) / 1000);
      if (Number.isSafeInteger(seconds) && seconds > 0) retryAfterSeconds = seconds;
    },
  });
  function rateLimit(error: { code?: string; status?: number }): ActionResult | null {
    if (error.code === "over_email_send_rate_limit") {
      return {
        status: "error",
        message: "Confirmation emails are temporarily limited. Check your inbox and spam folder for an earlier link. If none arrived, try again later.",
        retryAfterSeconds,
      };
    }
    if (error.code === "over_request_rate_limit" || error.status === 429) {
      return { status: "error", message: "Too many requests. Please wait before trying again.", retryAfterSeconds };
    }
    return null;
  }
  return { client, rateLimit };
}

function logAuthFailure(event: string, error: { code?: string; status?: number }) {
  // Next's dev log collapses object arguments to {}. Never log the provider message or address.
  console.error(JSON.stringify({ event, code: error.code ?? "unknown", status: error.status }));
}

/** Creates a new account. Consent and profile are written by the signup trigger, in the same transaction. */
export async function signUpAction(input: unknown): Promise<ActionResult> {
  const parsed = registerSchema.safeParse(input);
  if (!parsed.success) return invalidInput(parsed.error);

  const { fullName, email, password, primaryRole } = parsed.data;

  try {
    const attempt = authAttempt();
    const supabase = await attempt.client;
    const siteUrl = getSiteUrl();

    const { data, error } = await supabase.auth.signUp({
      email: email.toLowerCase(),
      password,
      options: {
        emailRedirectTo: `${siteUrl}/auth/callback?next=/onboarding`,
        data: {
          full_name: fullName,
          primary_role: primaryRole,
          privacy_notice_version: PRIVACY_NOTICE_VERSION,
        },
      },
    });

    if (error) {
      logAuthFailure("signup_failed", error);
      const limited = attempt.rateLimit(error);
      if (limited) return limited;
      if (error.code === "weak_password") {
        return {
          status: "error",
          message: "Choose a stronger password.",
          fieldErrors: { password: "Choose a stronger password." },
        };
      }
      if (error.code === "email_address_not_authorized") {
        return { status: "error", message: "Email delivery is unavailable for this address. Please contact support." };
      }
      if (error.code === "email_address_invalid") {
        return { status: "error", message: "Check your email address.", fieldErrors: { email: "Use a valid email address that can receive mail." } };
      }
      // Auth misconfiguration (Email provider off, or "Allow new users to sign up" off).
      if (error.code === "email_provider_disabled" || error.code === "signup_disabled") {
        return { status: "error", message: UNAVAILABLE };
      }
      // Newer Auth returns an error for an existing email instead of an empty identities list.
      // Keep the response neutral so the form never confirms that the address is registered.
      if (error.code === "user_already_exists" || error.code === "email_exists") return CHECK_EMAIL;
      return { status: "error", message: "We could not create your account. Try again." };
    }

    const user = data.user;
    // Supabase may return an empty identities list for an email that already has an account.
    // The response is the same as a new signup, so the form does not reveal that the account exists.
    const isNewAccount = Boolean(user && user.identities && user.identities.length > 0);
    if (user && isNewAccount) {
      await recordAuditEvent({
        actorId: user.id,
        action: "account.registered",
        entityType: "profile",
        entityId: user.id,
        metadata: { primary_role: primaryRole, email_confirmation_required: data.session === null },
      });
    }

    if (data.session) {
      return { status: "ok", message: "Your account is ready.", redirectTo: "/onboarding" };
    }

    return CHECK_EMAIL;
  } catch (error) {
    console.error("signup_unavailable", { code: error instanceof Error ? error.name : "unknown" });
    return { status: "error", message: "Accounts are not available right now. Try again later." };
  }
}

/** Signs in with email and password. Login errors are generic, so they never reveal which part was wrong. */
export async function signInAction(
  input: unknown,
  next?: string | null,
): Promise<ActionResult> {
  const parsed = loginSchema.safeParse(input);
  if (!parsed.success) return invalidInput(parsed.error);

  try {
    const attempt = authAttempt();
    const supabase = await attempt.client;
    const { data, error } = await supabase.auth.signInWithPassword({
      email: parsed.data.email.toLowerCase(),
      password: parsed.data.password,
    });

    if (error) {
      logAuthFailure("signin_failed", error);
      if (error.code === "email_not_confirmed") {
        return {
          status: "ok",
          message: "Confirm your email to continue.",
          redirectTo: "/verify-email",
        };
      }
      const limited = attempt.rateLimit(error);
      if (limited) return limited;
      if (error.code === "email_provider_disabled" || error.code === "signup_disabled") {
        return { status: "error", message: UNAVAILABLE };
      }
      return { status: "error", message: "Email or password is incorrect." };
    }

    if (next) {
      return { status: "ok", message: "Logged in.", redirectTo: safeNextPath(next, "/dashboard") };
    }

    const { data: row, error: profileError } = await supabase
      .from("profiles")
      .select("platform_role, primary_role, onboarded_at")
      .eq("id", data.user.id)
      .maybeSingle();

    let profile: ProfileState | null = null;
    if (!profileError && row) {
      profile = {
        platformRole: row.platform_role,
        primaryRole: row.primary_role,
        onboarded: row.onboarded_at !== null,
      };
    } else {
      // Auth user without a profiles row (created before the signup trigger, or trigger failed).
      console.error("profile_read_failed", { code: profileError?.code ?? "missing" });
      profile = await ensureProfileForAuthUser(data.user);
    }

    if (!profile) {
      return {
        status: "error",
        message: "Your account profile could not be loaded. Try again later.",
      };
    }

    return { status: "ok", message: "Logged in.", redirectTo: destinationForProfile(profile) };
  } catch (error) {
    console.error("signin_unavailable", { code: error instanceof Error ? error.name : "unknown" });
    return { status: "error", message: GENERIC_ERROR };
  }
}

/**
 * Sends a reset email. The response is the same whether or not the account exists.
 * A missing server configuration is reported as an error, because no email is sent in that case.
 * Known limitation: if the email provider fails, the neutral message is still shown.
 */
export async function requestPasswordResetAction(input: unknown): Promise<ActionResult> {
  const parsed = forgotPasswordSchema.safeParse(input);
  if (!parsed.success) return invalidInput(parsed.error);

  let supabase: Awaited<ReturnType<typeof createServerSupabaseClient>>;
  let siteUrl: string;
  try {
    supabase = await createServerSupabaseClient();
    siteUrl = getSiteUrl();
  } catch (error) {
    console.error("reset_request_unavailable", { code: error instanceof Error ? error.name : "unknown" });
    return { status: "error", message: UNAVAILABLE };
  }

  try {
    const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email.toLowerCase(), {
      redirectTo: `${siteUrl}/auth/callback?next=/reset-password`,
    });
    // Rate-limit errors are not shown differently either: the limit may apply only to some addresses.
    if (error) logAuthFailure("reset_request_failed", error);
  } catch (error) {
    console.error("reset_request_failed", { code: error instanceof Error ? error.name : "unknown" });
  }

  return { status: "ok", message: NEUTRAL_RESET };
}

/** Sets a new password for the recovery session created by the reset link. */
export async function resetPasswordAction(input: unknown): Promise<ActionResult> {
  const parsed = resetPasswordSchema.safeParse(input);
  if (!parsed.success) return invalidInput(parsed.error);

  try {
    const supabase = await createServerSupabaseClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return {
        status: "error",
        message: "This reset link has expired. Request a new one.",
      };
    }

    // The schema cannot see the account email, so this check runs here.
    if (user.email && parsed.data.password.toLowerCase() === user.email.toLowerCase()) {
      return {
        status: "error",
        message: "Your password cannot be your email address.",
        fieldErrors: { password: "Your password cannot be your email address." },
      };
    }

    const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
    if (error) {
      console.error("password_update_failed", { code: error.code ?? "unknown" });
      if (error.code === "weak_password") {
        return {
          status: "error",
          message: "Choose a stronger password.",
          fieldErrors: { password: "Choose a stronger password." },
        };
      }
      return { status: "error", message: GENERIC_ERROR };
    }

    await recordAuditEvent({
      actorId: user.id,
      action: "account.password_changed",
      entityType: "profile",
      entityId: user.id,
    });

    // Sign out this session, so the user logs in again with the new password.
    await supabase.auth.signOut();
    return {
      status: "ok",
      message: "Your password is updated. Log in with your new password.",
      redirectTo: "/login?reset=1",
    };
  } catch (error) {
    console.error("password_update_unavailable", { code: error instanceof Error ? error.name : "unknown" });
    return { status: "error", message: GENERIC_ERROR };
  }
}

/** Resends the confirmation email. Neutral response, as with password reset. */
export async function resendVerificationAction(input: unknown): Promise<ActionResult> {
  const parsed = resendVerificationSchema.safeParse(input);
  if (!parsed.success) return invalidInput(parsed.error);

  let supabase: Awaited<ReturnType<typeof createServerSupabaseClient>>;
  let siteUrl: string;
  try {
    supabase = await createServerSupabaseClient();
    siteUrl = getSiteUrl();
  } catch (error) {
    console.error("resend_unavailable", { code: error instanceof Error ? error.name : "unknown" });
    return { status: "error", message: UNAVAILABLE };
  }

  try {
    const { error } = await supabase.auth.resend({
      type: "signup",
      email: parsed.data.email.toLowerCase(),
      options: { emailRedirectTo: `${siteUrl}/auth/callback?next=/onboarding` },
    });
    if (error) logAuthFailure("resend_failed", error);
  } catch (error) {
    console.error("resend_failed", { code: error instanceof Error ? error.name : "unknown" });
  }

  return { status: "ok", message: NEUTRAL_RESEND };
}

/** Saves onboarding fields and marks the profile onboarded. Runs as the user, so RLS and column grants apply. */
export async function completeOnboardingAction(input: unknown): Promise<ActionResult> {
  const parsed = onboardingSchema.safeParse(input);
  if (!parsed.success) return invalidInput(parsed.error);

  try {
    const supabase = await createServerSupabaseClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user || !user.email_confirmed_at) {
      return { status: "error", message: "Log in with a confirmed email to continue." };
    }

    const { data: existing, error: readError } = await supabase
      .from("profiles")
      .select("platform_role, primary_role, onboarded_at")
      .eq("id", user.id)
      .maybeSingle();

    if (readError || !existing) {
      console.error("profile_read_failed", { code: readError?.code ?? "missing" });
      return { status: "error", message: "Your profile could not be loaded. Try again later." };
    }

    if (existing.onboarded_at !== null) {
      return {
        status: "ok",
        message: "Your profile is already set up.",
        redirectTo: destinationForProfile({
          platformRole: existing.platform_role,
          primaryRole: existing.primary_role,
          onboarded: true,
        }),
      };
    }

    const { fullName, headline, primaryRole } = parsed.data;
    const { data: updated, error } = await supabase
      .from("profiles")
      .update({
        full_name: fullName,
        headline: headline && headline.length > 0 ? headline : null,
        primary_role: primaryRole,
        onboarded_at: new Date().toISOString(),
      })
      .eq("id", user.id)
      .select("platform_role, primary_role, onboarded_at");

    // An update blocked by RLS returns no rows and no error. Treat that as a failure.
    if (error || !updated || updated.length !== 1) {
      console.error("onboarding_failed", { code: error?.code ?? "no_rows" });
      return { status: "error", message: "We could not save your profile. Try again." };
    }

    const row = updated[0];
    if (!row) return { status: "error", message: GENERIC_ERROR };

    await recordAuditEvent({
      actorId: user.id,
      action: "profile.onboarded",
      entityType: "profile",
      entityId: user.id,
      metadata: { primary_role: primaryRole },
    });

    return {
      status: "ok",
      message: "Your profile is saved.",
      redirectTo: destinationForProfile({
        platformRole: row.platform_role,
        primaryRole: row.primary_role,
        onboarded: true,
      }),
    };
  } catch (error) {
    console.error("onboarding_unavailable", { code: error instanceof Error ? error.name : "unknown" });
    return { status: "error", message: GENERIC_ERROR };
  }
}
