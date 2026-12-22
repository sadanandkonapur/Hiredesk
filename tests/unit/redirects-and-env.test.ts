import { describe, expect, it } from "vitest";
import { safeNextPath } from "@/lib/auth/redirects";
import { isSecretSupabaseKey, jwtRoleClaim, parsePublicSupabaseEnv, parseSiteOrigin, resolveSiteUrl } from "@/lib/env/public";

describe("site origin for confirmation and recovery links", () => {
  it.each(["http://localhost:3000", "https://localhost", "https://127.0.0.1",
    "https://[::1]", "http://hire.example", "https://hire.example/path",
    "https://hire.example/?redirect=other", "https://user:pass@hire.example", "file:///tmp"])(
    "rejects an unsafe production origin %s", (origin) => {
      expect(() => parseSiteOrigin(origin, true)).toThrow(/NEXT_PUBLIC_SITE_URL/);
    },
  );
  it("normalizes HTTPS origins and keeps local development working", () => {
    expect(parseSiteOrigin("https://hire.example/", true)).toBe("https://hire.example");
    expect(parseSiteOrigin("http://localhost:3000", false)).toBe("http://localhost:3000");
    expect(parseSiteOrigin("hire.example", true)).toBe("https://hire.example");
    expect(parseSiteOrigin('"https://hire.example"', true)).toBe("https://hire.example");
  });

  it("uses the Vercel production domain when the site URL is not set", () => {
    expect(resolveSiteUrl({
      NEXT_PUBLIC_SITE_URL: "",
      VERCEL_ENV: "production",
      VERCEL_PROJECT_PRODUCTION_URL: "hiredesk.vercel.app",
      VERCEL_URL: "hiredesk-abc.vercel.app",
    })).toBe("https://hiredesk.vercel.app");
  });

  it("keeps an explicitly configured site URL ahead of the Vercel domain", () => {
    expect(resolveSiteUrl({
      NEXT_PUBLIC_SITE_URL: "https://hiredesk.example",
      VERCEL_ENV: "production",
      VERCEL_PROJECT_PRODUCTION_URL: "hiredesk.vercel.app",
    })).toBe("https://hiredesk.example");
  });

  it("uses the Vercel production domain when production is configured with localhost", () => {
    expect(resolveSiteUrl({
      NEXT_PUBLIC_SITE_URL: "http://localhost:3000",
      VERCEL_ENV: "production",
      VERCEL_PROJECT_PRODUCTION_URL: "hiredesk.vercel.app",
    })).toBe("https://hiredesk.vercel.app");
  });

  it("still fails when neither a site URL nor a Vercel domain is available", () => {
    expect(() => resolveSiteUrl({ VERCEL_ENV: "production" })).toThrow(/NEXT_PUBLIC_SITE_URL/);
  });
});

describe("safeNextPath", () => {
  it.each([
    ["/dashboard", "/dashboard"],
    ["/recruiter?tab=team", "/recruiter?tab=team"],
    ["/onboarding", "/onboarding"],
  ])("accepts same-site path %s", (input, expected) => {
    expect(safeNextPath(input, "/fallback")).toBe(expected);
  });

  it.each([
    ["https://evil.example", "absolute URL"],
    ["//evil.example", "protocol-relative URL"],
    ["/\\evil.example", "backslash variant"],
    ["javascript:alert(1)", "javascript scheme"],
    ["dashboard", "relative without slash"],
    ["/dash board", "whitespace"],
    ["/path\nheader", "control character"],
    ["", "empty"],
  ])("rejects %s (%s)", (input) => {
    expect(safeNextPath(input, "/fallback")).toBe("/fallback");
  });

  it("falls back when the value is missing or absurdly long", () => {
    expect(safeNextPath(null, "/dashboard")).toBe("/dashboard");
    expect(safeNextPath(undefined, "/dashboard")).toBe("/dashboard");
    expect(safeNextPath(`/${"a".repeat(600)}`, "/dashboard")).toBe("/dashboard");
  });
});

function base64url(value: string): string {
  return Buffer.from(value, "utf8").toString("base64url");
}

function fakeJwt(payload: Record<string, unknown>): string {
  // Structure only. The signature is a placeholder and is never verified here.
  return `${base64url('{"alg":"HS256","typ":"JWT"}')}.${base64url(JSON.stringify(payload))}.signature`;
}

describe("Supabase key classification", () => {
  it("reads the role claim of a JWT-format key", () => {
    expect(jwtRoleClaim(fakeJwt({ role: "anon" }))).toBe("anon");
    expect(jwtRoleClaim("not-a-jwt")).toBeNull();
  });

  it("flags service-role JWTs and secret keys", () => {
    expect(isSecretSupabaseKey(fakeJwt({ role: "service_role" }))).toBe(true);
    expect(isSecretSupabaseKey("sb_secret_abc123")).toBe(true);
  });

  it("does not flag the publishable and anon keys", () => {
    expect(isSecretSupabaseKey("sb_publishable_abc123")).toBe(false);
    expect(isSecretSupabaseKey(fakeJwt({ role: "anon" }))).toBe(false);
  });
});

describe("parsePublicSupabaseEnv", () => {
  const valid = {
    NEXT_PUBLIC_SUPABASE_URL: "https://abcd.supabase.co",
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_abc123",
  };

  it("returns the URL and key when both are valid", () => {
    expect(parsePublicSupabaseEnv(valid)).toEqual({
      url: "https://abcd.supabase.co",
      publishableKey: "sb_publishable_abc123",
    });
  });

  it("fails loudly when the URL is missing", () => {
    expect(() =>
      parsePublicSupabaseEnv({ ...valid, NEXT_PUBLIC_SUPABASE_URL: undefined }),
    ).toThrow(/NEXT_PUBLIC_SUPABASE_URL is missing/);
  });

  it("fails loudly when the key is missing", () => {
    expect(() =>
      parsePublicSupabaseEnv({ ...valid, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: undefined }),
    ).toThrow(/NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY is missing/);
  });

  it("refuses a secret key in the public variable", () => {
    expect(() =>
      parsePublicSupabaseEnv({
        ...valid,
        NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: fakeJwt({ role: "service_role" }),
      }),
    ).toThrow(/secret or service-role key/);
  });

  it("rejects a URL that is not valid", () => {
    expect(() =>
      parsePublicSupabaseEnv({ ...valid, NEXT_PUBLIC_SUPABASE_URL: "not a url" }),
    ).toThrow(/not a valid URL/);
  });
});
