import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const sql = readFileSync(
  resolve(process.cwd(), "supabase/migrations/20261211130000_opportunities_applications.sql"),
  "utf8",
);

describe("migration 0007 static checks", () => {
  it("enables RLS on all six Phase 4 tables", () => {
    for (const table of [
      "opportunities",
      "opportunity_skills",
      "saved_opportunities",
      "applications",
      "application_events",
      "notifications",
    ]) {
      expect(sql).toContain(`alter table public.${table} enable row level security;`);
    }
  });

  it("creates GIN full-text search index, published-only trigger, and 90-day purge function", () => {
    expect(sql).toContain("opportunities_search_gin_idx");
    expect(sql).toContain("using gin (search_vector)");
    expect(sql).toContain("applications_only_published");
    expect(sql).toContain("purge_expired_deleted_applications()");
  });

  it("seeds sample opportunities with is_sample = true", () => {
    expect(sql).toContain("is_sample");
    expect(sql).toContain("Frontend Engineer (Next.js & TypeScript)");
  });
});
