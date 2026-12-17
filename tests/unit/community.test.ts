import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  checkReportRateLimit,
  createTeamSchema,
  moderationActionSchema,
  reportSchema,
} from "@/lib/validations/community";

const sql = readFileSync(
  resolve(process.cwd(), "supabase/migrations/20261211220000_community_collaboration.sql"),
  "utf8",
);

describe("Phase 8 community validation, rate limiting, and RLS migration", () => {
  it("validates team, report, and moderation schemas", () => {
    expect(createTeamSchema.safeParse({ name: "Hackathon Squad", visibility: "private" }).success).toBe(true);
    expect(
      reportSchema.safeParse({
        targetType: "profile",
        targetId: "11111111-1111-4111-8111-111111111111",
        reasonCode: "spam",
      }).success,
    ).toBe(true);
    expect(
      moderationActionSchema.safeParse({
        reportId: "11111111-1111-4111-8111-111111111111",
        action: "suspend_account",
      }).success,
    ).toBe(true);
  });

  it("rate limits abuse reports per user", () => {
    const actor = "rate-limit-test-user";
    const now = Date.now();
    for (let i = 0; i < 10; i++) {
      expect(checkReportRateLimit(actor, now + i)).toBe(true);
    }
    expect(checkReportRateLimit(actor, now + 20)).toBe(false);
  });

  it("enforces unordered-pair unique connections, blocker-only blocks, and authenticated RLS", () => {
    expect(sql).toMatch(/least\(requester_id, addressee_id\)/i);
    expect(sql).toMatch(/status = 'blocked' and requester_id = \(select auth\.uid\(\)\)/i);
    const policies = sql.match(/create policy [\s\S]*?;/g) ?? [];
    expect(policies.length).toBeGreaterThanOrEqual(14);
    for (const p of policies) {
      expect(p).toMatch(/\bto authenticated\b/);
    }
  });
});
