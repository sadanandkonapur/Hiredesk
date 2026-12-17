import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  DEFAULT_TIMEZONE,
  formatInterviewTime,
  hasTimeOverlap,
  scheduleInterviewSchema,
} from "@/lib/validations/interviews";

const sql = readFileSync(
  resolve(process.cwd(), "supabase/migrations/20261211200000_interviews.sql"),
  "utf8",
);

describe("interview scheduling validation, overlap detection, and RLS migration", () => {
  it("validates scheduleInterviewSchema", () => {
    expect(
      scheduleInterviewSchema.safeParse({
        organizationId: "11111111-1111-4111-8111-111111111111",
        applicationId: "22222222-2222-4222-8222-222222222222",
        scheduledAtUtc: "2026-12-20T09:00:00.000Z",
        durationMinutes: 45,
        format: "video",
        locationOrLink: "https://meet.example.com/abc",
        interviewerIds: [],
      }).success,
    ).toBe(true);
  });

  it("detects overlapping interview windows accurately", () => {
    expect(hasTimeOverlap("2026-12-20T09:00:00Z", 45, "2026-12-20T09:30:00Z", 30)).toBe(true);
    expect(hasTimeOverlap("2026-12-20T09:00:00Z", 45, "2026-12-20T09:45:00Z", 30)).toBe(false);
  });

  it("defaults timezone to Asia/Kolkata and formats UTC timestamps", () => {
    expect(DEFAULT_TIMEZONE).toBe("Asia/Kolkata");
    expect(formatInterviewTime("2026-12-20T09:00:00Z")).toContain("2026");
  });

  it("enables RLS on interviews and keeps interview_feedback org-only", () => {
    expect(sql).toMatch(/alter table public\.interviews enable row level security/i);
    expect(sql).toMatch(/alter table public\.interview_feedback enable row level security/i);
    const policies = sql.match(/create policy [\s\S]*?;/g) ?? [];
    expect(policies.length).toBe(6);
    for (const p of policies) {
      expect(p).toMatch(/\bto authenticated\b/);
    }
    const feedbackSection = sql.slice(sql.indexOf("create table if not exists public.interview_feedback"));
    expect(feedbackSection).not.toMatch(/a\.user_id/i);
  });
});
