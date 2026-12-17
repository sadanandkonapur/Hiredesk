import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  analyticsEventSchema,
  buildOrgAggregateCsv,
  computeTimeToStageHours,
  escapeHtml,
} from "@/lib/validations/analytics";

const sql = readFileSync(
  resolve(process.cwd(), "supabase/migrations/20261211230000_analytics_automation.sql"),
  "utf8",
);

describe("Phase 9 analytics, CSV export, HTML escaping, and job-lock migration", () => {
  it("enforces allowlisted analytics events and strict properties", () => {
    expect(
      analyticsEventSchema.safeParse({
        eventName: "application_submitted",
        entityType: "application",
        properties: { status: "submitted" },
      }).success,
    ).toBe(true);

    expect(
      analyticsEventSchema.safeParse({
        eventName: "application_submitted",
        entityType: "application",
        properties: { email: "leak@example.com" },
      }).success,
    ).toBe(false);
  });

  it("returns null for time-to-stage below minimum sample size", () => {
    expect(computeTimeToStageHours([2, 4, 6, 8])).toBeNull();
    expect(computeTimeToStageHours([2, 4, 6, 8, 10])).toEqual({
      averageHours: 6,
      sampleSize: 5,
    });
  });

  it("builds aggregate-only CSV with formula-injection protection and escapes HTML", () => {
    const csv = buildOrgAggregateCsv([
      { title: "=CMD()", status: "published", applications: 5, shortlisted: 2, hired: 1 },
    ]);
    expect(csv).toContain(`"'=CMD()"`);
    expect(escapeHtml(`<script>alert("x")</script>`)).toBe(
      "&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;",
    );
  });

  it("enables RLS on Phase 9 tables and enforces a partial unique job lock index", () => {
    expect(sql).toMatch(/create unique index if not exists idx_job_runs_active_lock/i);
    expect(sql).toMatch(/where status = 'running'/i);
    expect(sql).toMatch(/alter table public\.analytics_events enable row level security/i);
    expect(sql).toMatch(/alter table public\.job_runs enable row level security/i);
  });
});
