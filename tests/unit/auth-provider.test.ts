// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { signInAction, signUpAction } from "@/features/auth/actions";

vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({
  cookies: async () => ({ getAll: () => [], set: vi.fn() }),
}));
vi.mock("@/services/audit", () => ({ recordAuditEvent: vi.fn() }));

const registration = {
  fullName: "Test Applicant",
  email: "applicant@example.com",
  password: "test-only password",
  primaryRole: "individual",
  acceptedPrivacy: true,
};

// Exercise the installed Supabase SSR client. Only the HTTP boundary is stubbed.
describe("Supabase authentication responses", () => {
  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "http://localhost:3000");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://test.supabase.invalid");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "test-public-key");
    vi.spyOn(console, "error").mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("preserves the email quota code and Retry-After through the SDK without retrying signup", async () => {
    const send = vi.fn().mockResolvedValue(Response.json(
      { code: "over_email_send_rate_limit", message: "Email limit exceeded" },
      { status: 429, headers: { "Retry-After": "122", "X-Supabase-Api-Version": "2024-01-01" } },
    ));
    vi.stubGlobal("fetch", send);
    const result = await signUpAction(registration);
    expect(send).toHaveBeenCalledTimes(1);
    expect(result).toMatchObject({ status: "error", retryAfterSeconds: 122 });
    expect(result.message).toMatch(/confirmation emails/i);
  });

  it("reaches verification on signup and onboarding on a valid password session", async () => {
    const user = { id: "test-applicant", identities: [{ provider: "email" }] };
    const send = vi.fn()
      .mockResolvedValueOnce(Response.json(user))
      .mockResolvedValueOnce(Response.json({
        access_token: "test-access", refresh_token: "test-refresh", expires_in: 3600,
        token_type: "bearer", user: { ...user, email_confirmed_at: new Date().toISOString() },
      }))
      .mockResolvedValueOnce(Response.json([{
        platform_role: "member", primary_role: "individual", onboarded_at: null,
      }]));
    vi.stubGlobal("fetch", send);
    expect(await signUpAction(registration)).toMatchObject({ redirectTo: "/verify-email" });
    expect(await signInAction(registration)).toMatchObject({ status: "ok", redirectTo: "/onboarding" });
    expect(send).toHaveBeenCalledTimes(3);
  });
});
