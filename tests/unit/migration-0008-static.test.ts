import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const sql = readFileSync(
  resolve(process.cwd(), "supabase/migrations/20261211140000_ai_career_twin.sql"),
  "utf8",
);

describe("migration 0008 static checks", () => {
  it("enables RLS on all five AI tables", () => {
    for (const table of [
      "ai_runs",
      "ai_suggestions",
      "career_plans",
      "career_plan_steps",
      "recommendations",
    ]) {
      expect(sql).toContain(`alter table public.${table} enable row level security;`);
    }
  });

  it("prevents duplicate in-flight ai_runs and keeps ai_runs read-only for authenticated", () => {
    expect(sql).toContain("ai_runs_in_flight_uniq");
    expect(sql).toContain("grant select on public.ai_runs to authenticated;");
    expect(sql).not.toMatch(/grant insert[^;]*on public\.ai_runs to authenticated/);
  });
});
