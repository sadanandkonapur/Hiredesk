import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const sql = readFileSync(
  resolve(process.cwd(), "supabase/migrations/20261211110000_evidence.sql"),
  "utf8",
);

describe("migration 0005 static checks", () => {
  it("enables RLS on evidence and evidence_skills", () => {
    expect(sql).toContain("alter table public.evidence enable row level security;");
    expect(sql).toContain("alter table public.evidence_skills enable row level security;");
  });

  it("enforces url-or-file and verified-fields check constraints", () => {
    expect(sql).toContain("evidence_has_url_or_file");
    expect(sql).toContain("evidence_verified_fields");
  });

  it("never grants verification_status, verified_by, verified_at, source, or user_id for update", () => {
    const grants = sql.match(/grant update \([^)]+\)[\s\S]*?;/g) ?? [];
    expect(grants.length).toBe(1);
    for (const forbidden of [
      "user_id",
      "source",
      "verification_status",
      "verified_by",
      "verified_at",
    ]) {
      expect(grants[0]).not.toMatch(new RegExp(`\\b${forbidden}\\b`));
    }
  });

  it("scopes all 7 policies explicitly to authenticated", () => {
    const policies = sql.match(/create policy [\s\S]*?;/g) ?? [];
    expect(policies.length).toBe(7);
    for (const policy of policies) {
      expect(policy).toMatch(/\bto authenticated\b/);
    }
  });
});
