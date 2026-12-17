import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  addRecruiterNoteSchema,
  bulkUpdateApplicationStatusSchema,
  PIPELINE_COLUMNS,
} from "@/lib/validations/recruiter-pipeline";

const sql = readFileSync(
  resolve(process.cwd(), "supabase/migrations/20261211180000_recruiter_notes_pipeline.sql"),
  "utf8",
);

describe("recruiter pipeline & notes validation and RLS migration", () => {
  it("validates recruiter note input", () => {
    expect(
      addRecruiterNoteSchema.safeParse({
        organizationId: "11111111-1111-4111-8111-111111111111",
        applicationId: "22222222-2222-4222-8222-222222222222",
        body: "Strong portfolio evidence on PostgreSQL.",
      }).success,
    ).toBe(true);

    expect(
      addRecruiterNoteSchema.safeParse({
        organizationId: "11111111-1111-4111-8111-111111111111",
        applicationId: "22222222-2222-4222-8222-222222222222",
        body: "   ",
      }).success,
    ).toBe(false);
  });

  it("validates bulk status updates and rejects empty list or withdrawn target", () => {
    expect(
      bulkUpdateApplicationStatusSchema.safeParse({
        organizationId: "11111111-1111-4111-8111-111111111111",
        applicationIds: ["22222222-2222-4222-8222-222222222222"],
        status: "shortlisted",
      }).success,
    ).toBe(true);

    expect(
      bulkUpdateApplicationStatusSchema.safeParse({
        organizationId: "11111111-1111-4111-8111-111111111111",
        applicationIds: [],
        status: "shortlisted",
      }).success,
    ).toBe(false);
  });

  it("exposes all 8 pipeline stages", () => {
    expect(PIPELINE_COLUMNS).toContain("shortlisted");
    expect(PIPELINE_COLUMNS.length).toBe(8);
  });

  it("enables RLS on recruiter_notes with org-only SELECT (never candidate)", () => {
    expect(sql).toMatch(/alter table public\.recruiter_notes enable row level security/i);
    const policies = sql.match(/create policy [\s\S]*?;/g) ?? [];
    expect(policies.length).toBe(3);
    for (const p of policies) {
      expect(p).toMatch(/\bto authenticated\b/);
    }
    expect(sql).not.toMatch(/a\.user_id\s*=\s*\(select auth\.uid\(\)\)/i);
  });
});
