import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const nextConfig = readFileSync(resolve(process.cwd(), "next.config.ts"), "utf8");
const migrationsDir = resolve(process.cwd(), "supabase/migrations");

describe("Phase 10 production hardening checks", () => {
  it("configures core HTTP security headers in next.config.ts", () => {
    expect(nextConfig).toContain("Strict-Transport-Security");
    expect(nextConfig).toContain("X-Frame-Options");
    expect(nextConfig).toContain("X-Content-Type-Options");
    expect(nextConfig).toContain("Referrer-Policy");
  });

  it("enables row level security in every migration that creates tables", () => {
    const files = readdirSync(migrationsDir).filter((f) => f.endsWith(".sql"));
    expect(files.length).toBeGreaterThanOrEqual(15);
    for (const file of files) {
      const sql = readFileSync(resolve(migrationsDir, file), "utf8");
      if (/create table /i.test(sql)) {
        expect(sql, `Expected RLS enabled in ${file}`).toMatch(/enable row level security/i);
      }
    }
  });
});
