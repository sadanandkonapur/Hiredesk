import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  const supabase = {
    auth: {
      signUp: vi.fn(),
      signInWithPassword: vi.fn(),
      resetPasswordForEmail: vi.fn(),
      resend: vi.fn(),
      getUser: vi.fn(),
      updateUser: vi.fn(),
      signOut: vi.fn(),
    },
    from: vi.fn(),
  };
  return {
    supabase,
    recordAuditEvent: vi.fn<(event: unknown) => Promise<void>>(async () => undefined),
  };
});

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({
  createServerSupabaseClient: vi.fn(async () => mocks.supabase),
}));
vi.mock("@/services/audit", () => ({ recordAuditEvent: mocks.recordAuditEvent }));

import {
  completeOnboardingAction,
  requestPasswordResetAction,
  resetPasswordAction,
  signInAction,
  signUpAction,
} from "@/features/auth/actions";
import { PRIVACY_NOTICE_VERSION } from "@/config/legal";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const validRegistration = {
  fullName: "Asha Rao",
  email: "asha@example.com",
  password: "correct horse battery",
  primaryRole: "individual",
  acceptedPrivacy: true,
};

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_SITE_URL", "http://localhost:3000");
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  mocks.recordAuditEvent.mockClear();
  for (const fn of Object.values(mocks.supabase.auth)) fn.mockReset();
  mocks.supabase.from.mockReset();
});

describe("requestPasswordResetAction: no account enumeration", () => {
  it("returns the same message whether the email exists or Supabase errors", async () => {
    mocks.supabase.auth.resetPasswordForEmail.mockResolvedValueOnce({ data: {}, error: null });
    const existing = await requestPasswordResetAction({ email: "known@example.com" });

    mocks.supabase.auth.resetPasswordForEmail.mockResolvedValueOnce({
      data: {},
      error: { code: "user_not_found", message: "User not found" },
    });
    const unknown = await requestPasswordResetAction({ email: "unknown@example.com" });

    expect(existing).toEqual(unknown);
    expect(existing.status).toBe("ok");
  });

  it("returns the same message for a rate-limit error", async () => {
    mocks.supabase.auth.resetPasswordForEmail.mockResolvedValueOnce({
      data: {},
      error: { code: "over_email_send_rate_limit", message: "rate" },
    });
    const result = await requestPasswordResetAction({ email: "a@example.com" });
    expect(result.status).toBe("ok");
  });

  it("sends the redirect to the callback, built from the configured site URL", async () => {
    mocks.supabase.auth.resetPasswordForEmail.mockResolvedValueOnce({ data: {}, error: null });
    await requestPasswordResetAction({ email: "a@example.com" });
    expect(mocks.supabase.auth.resetPasswordForEmail).toHaveBeenCalledWith("a@example.com", {
      redirectTo: "http://localhost:3000/auth/callback?next=/reset-password",
    });
  });

  it("reports an error, not a neutral success, when the server is not configured", async () => {
    // Without configuration no email is sent, so the visitor must not be told one was.
    vi.mocked(createServerSupabaseClient).mockRejectedValueOnce(
      new Error("Supabase configuration is invalid. NEXT_PUBLIC_SUPABASE_URL is missing."),
    );
    const result = await requestPasswordResetAction({ email: "a@example.com" });
    expect(result.status).toBe("error");
    expect(result.message).not.toMatch(/sent|inbox/i);
  });

  it("does not call Supabase when the email is invalid", async () => {
    const result = await requestPasswordResetAction({ email: "nope" });
    expect(result.status).toBe("error");
    expect(mocks.supabase.auth.resetPasswordForEmail).not.toHaveBeenCalled();
  });
});

describe("signInAction", () => {
  it("honors the provider's retry delay even on a 429 without a code", async () => {
    vi.mocked(createServerSupabaseClient).mockImplementationOnce(async (options) => {
      options?.onAuthRateLimit?.("125");
      return mocks.supabase as unknown as Awaited<ReturnType<typeof createServerSupabaseClient>>;
    });
    mocks.supabase.auth.signInWithPassword.mockResolvedValueOnce({ error: { status: 429 } });
    const result = await signInAction({ email: "a@example.com", password: "a-password" });
    expect(result).toMatchObject({ status: "error", retryAfterSeconds: 125 });
    expect(result.message).toMatch(/too many requests/i);
  });

  it("returns a generic error that does not say which part was wrong", async () => {
    mocks.supabase.auth.signInWithPassword.mockResolvedValueOnce({
      data: { user: null },
      error: { code: "invalid_credentials", message: "Invalid login credentials" },
    });
    const result = await signInAction({ email: "a@example.com", password: "wrong-password" });
    expect(result).toEqual({ status: "error", message: "Email or password is incorrect." });
  });

  it("sends an unconfirmed user to the verify-email page", async () => {
    mocks.supabase.auth.signInWithPassword.mockResolvedValueOnce({
      data: { user: null },
      error: { code: "email_not_confirmed", message: "Email not confirmed" },
    });
    const result = await signInAction({ email: "a@example.com", password: "whatever-password" });
    expect(result).toMatchObject({ status: "ok", redirectTo: "/verify-email" });
  });

  it("uses a safe next path and ignores an open redirect", async () => {
    mocks.supabase.auth.signInWithPassword.mockResolvedValueOnce({
      data: { user: { id: "u1" } },
      error: null,
    });
    const result = await signInAction({ email: "a@example.com", password: "whatever-password" }, "https://evil.example");
    expect(result).toMatchObject({ status: "ok", redirectTo: "/dashboard" });
  });

  it("does not call Supabase when input fails validation", async () => {
    const result = await signInAction({ email: "bad", password: "" });
    expect(result.status).toBe("error");
    expect(mocks.supabase.auth.signInWithPassword).not.toHaveBeenCalled();
  });
});

describe("signUpAction", () => {
  it("distinguishes confirmation quotas from request throttles and logs only the code and status", async () => {
    mocks.supabase.auth.signUp.mockResolvedValueOnce({
      error: { code: "over_email_send_rate_limit", status: 429, message: validRegistration.email },
    });
    const result = await signUpAction(validRegistration);
    expect(result).toMatchObject({ status: "error", retryAfterSeconds: 60 });
    expect(result.message).toMatch(/confirmation emails/i);
    expect(console.error).toHaveBeenCalledWith(JSON.stringify({
      event: "signup_failed", code: "over_email_send_rate_limit", status: 429,
    }));
    expect(mocks.supabase.auth.signUp).toHaveBeenCalledTimes(1);
    expect(mocks.recordAuditEvent).not.toHaveBeenCalled();
  });

  it("does not tell a visitor to retry an unauthorized sender configuration", async () => {
    mocks.supabase.auth.signUp.mockResolvedValueOnce({ error: { code: "email_address_not_authorized" } });
    const result = await signUpAction(validRegistration);
    expect(result).toMatchObject({ status: "error", message: expect.stringMatching(/email delivery/i) });
    expect(result).not.toHaveProperty("retryAfterSeconds");
  });

  it("does not call Supabase when the registration is invalid", async () => {
    const result = await signUpAction({ ...validRegistration, acceptedPrivacy: false });
    expect(result).toMatchObject({ status: "error", message: "Check the highlighted fields." });
    expect(mocks.supabase.auth.signUp).not.toHaveBeenCalled();
  });

  it("passes the privacy notice version in metadata so the trigger records consent", async () => {
    mocks.supabase.auth.signUp.mockResolvedValueOnce({
      data: { user: { id: "u1", identities: [{ id: "i1" }] }, session: null },
      error: null,
    });
    await signUpAction(validRegistration);
    const call = mocks.supabase.auth.signUp.mock.calls[0]?.[0] as {
      options: { data: Record<string, string> };
    };
    expect(call.options.data.privacy_notice_version).toBe(PRIVACY_NOTICE_VERSION);
    expect(call.options.data.primary_role).toBe("individual");
  });

  it("records an audit event for a new account, without any personal content", async () => {
    mocks.supabase.auth.signUp.mockResolvedValueOnce({
      data: { user: { id: "u1", identities: [{ id: "i1" }] }, session: null },
      error: null,
    });
    await signUpAction(validRegistration);

    expect(mocks.recordAuditEvent).toHaveBeenCalledTimes(1);
    const event = mocks.recordAuditEvent.mock.calls[0]?.[0] as {
      metadata: Record<string, unknown>;
      action: string;
    };
    expect(event.action).toBe("account.registered");
    expect(JSON.stringify(event)).not.toMatch(/@|correct horse|Asha/);
  });

  it("gives the same neutral response for an existing email, and records no audit event", async () => {
    mocks.supabase.auth.signUp.mockResolvedValueOnce({
      data: { user: { id: "u1", identities: [] }, session: null },
      error: null,
    });
    const existing = await signUpAction(validRegistration);

    mocks.supabase.auth.signUp.mockResolvedValueOnce({
      data: { user: { id: "u2", identities: [{ id: "i2" }] }, session: null },
      error: null,
    });
    const fresh = await signUpAction({ ...validRegistration, email: "new@example.com" });

    expect(existing).toEqual(fresh);
    expect(fresh).toMatchObject({ status: "ok", redirectTo: "/verify-email" });
    expect(mocks.recordAuditEvent).toHaveBeenCalledTimes(1);
  });

  it("returns a field error for a weak password from Supabase", async () => {
    mocks.supabase.auth.signUp.mockResolvedValueOnce({
      data: { user: null, session: null },
      error: { code: "weak_password", message: "weak" },
    });
    const result = await signUpAction(validRegistration);
    expect(result).toMatchObject({ status: "error", fieldErrors: { password: "Choose a stronger password." } });
  });
});

describe("completeOnboardingAction", () => {
  it("treats a write that RLS blocks (zero rows, no error) as a failure", async () => {
    mocks.supabase.auth.getUser.mockResolvedValueOnce({
      data: { user: { id: "u1", email_confirmed_at: "2026-12-10T00:00:00Z" } },
      error: null,
    });
    const readChain = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({
        data: { platform_role: "member", primary_role: "individual", onboarded_at: null },
        error: null,
      }),
    };
    const writeChain = {
      update: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      select: vi.fn().mockResolvedValue({ data: [], error: null }),
    };
    mocks.supabase.from.mockReturnValueOnce(readChain).mockReturnValueOnce(writeChain);

    const result = await completeOnboardingAction({
      fullName: "Asha Rao",
      headline: "",
      primaryRole: "individual",
    });
    expect(result).toEqual({ status: "error", message: "We could not save your profile. Try again." });
    expect(mocks.recordAuditEvent).not.toHaveBeenCalled();
  });

  it("refuses to run for an unverified email", async () => {
    mocks.supabase.auth.getUser.mockResolvedValueOnce({
      data: { user: { id: "u1", email_confirmed_at: null } },
      error: null,
    });
    const result = await completeOnboardingAction({ fullName: "Asha", headline: "", primaryRole: "individual" });
    expect(result.status).toBe("error");
    expect(mocks.supabase.from).not.toHaveBeenCalled();
  });
});

describe("resetPasswordAction: password must not equal the account email", () => {
  it("rejects a new password that equals the account email, ignoring case, and does not update", async () => {
    mocks.supabase.auth.getUser.mockResolvedValueOnce({
      data: { user: { id: "user-1", email: "Asha@Example.com" } },
    });
    const result = await resetPasswordAction({
      password: "asha@example.com",
      confirmPassword: "asha@example.com",
    });
    expect(result).toMatchObject({
      status: "error",
      fieldErrors: { password: expect.stringMatching(/cannot be your email/i) },
    });
    expect(mocks.supabase.auth.updateUser).not.toHaveBeenCalled();
  });

  it("accepts a different password and updates it", async () => {
    mocks.supabase.auth.getUser.mockResolvedValueOnce({
      data: { user: { id: "user-1", email: "asha@example.com" } },
    });
    mocks.supabase.auth.updateUser.mockResolvedValueOnce({ error: null });
    mocks.supabase.auth.signOut.mockResolvedValueOnce({ error: null });
    const result = await resetPasswordAction({
      password: "correct horse battery",
      confirmPassword: "correct horse battery",
    });
    expect(result.status).toBe("ok");
    expect(mocks.supabase.auth.updateUser).toHaveBeenCalledWith({ password: "correct horse battery" });
  });
});
