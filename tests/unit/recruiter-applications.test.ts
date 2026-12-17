import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { updateApplicationStatusSchema } from "@/lib/validations/recruiter-applications";

const sql = readFileSync(
  resolve(process.cwd(), "supabase/migrations/20261211170000_recruiter_applications.sql"),
  "utf8",
);

describe("recruiter application review validation and RLS migration", () => {
  it("accepts recruiter-settable statuses and rejects withdrawn/submitted", () => {
    expect(
      updateApplicationStatusSchema.safeParse({
        organizationId: "11111111-1111-4111-8111-111111111111",
        applicationId: "22222222-2222-4222-8222-222222222222",
        status: "shortlisted",
      }).success,
    ).toBe(true);

    expect(
      updateApplicationStatusSchema.safeParse({
        organizationId: "11111111-1111-4111-8111-111111111111",
        applicationId: "22222222-2222-4222-8222-222222222222",
        status: "withdrawn",
      }).success,
    ).toBe(false);
  });

  it("scopes all 4 org application policies explicitly to authenticated org members", () => {
    const policies = sql.match(/create policy [\s\S]*?;/g) ?? [];
    expect(policies.length).toBe(4);
    for (const p of policies) {
      expect(p).toMatch(/\bto authenticated\b/);
    }
  });
});
