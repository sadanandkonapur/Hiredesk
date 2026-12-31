import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

describe("production build configuration", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv("VERCEL_ENV", "production");
    vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", "");
    vi.stubEnv("VERCEL_URL", "");
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://example.org");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "sb_publishable_test");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "sb_secret_test");
  });

  afterEach(() => { vi.unstubAllEnvs(); });

  it("accepts a complete production configuration", async () => {
    await expect(import("../../next.config")).resolves.toHaveProperty("default");
  });

  it.each([
    ["NEXT_PUBLIC_SITE_URL", "http://localhost:3000"],
    ["NEXT_PUBLIC_SUPABASE_URL", "http://example.org"],
    ["NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "sb_secret_test"],
    ["SUPABASE_SERVICE_ROLE_KEY", ""],
  ] as const)("blocks an invalid %s", async (key, value) => {
    vi.stubEnv(key, value);
    await expect(import("../../next.config")).rejects.toThrow(key);
  });
});
