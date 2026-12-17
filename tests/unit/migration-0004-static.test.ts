import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const sql = readFileSync(
  resolve(process.cwd(), "supabase/migrations/20261211100000_resumes.sql"),
  "utf8",
);

describe("migration 0004 static checks", () => {
  it("enables RLS on resumes and enforces one primary per user", () => {
    expect(sql).toContain("alter table public.resumes enable row level security;");
    expect(sql).toContain("resumes_one_primary_per_user_idx");
  });

  it("creates a private resumes bucket with 5 MiB limit and PDF/DOCX allowlist", () => {
    expect(sql).toContain("'resumes'");
    expect(sql).toContain("5242880");
    expect(sql).toContain("application/pdf");
    expect(sql).toContain(
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    );
  });

  it("never grants user_id or status for update", () => {
    const grants = sql.match(/grant update \([^)]+\)[\s\S]*?;/g) ?? [];
    expect(grants.length).toBe(1);
    expect(grants[0]).not.toMatch(/\buser_id\b/);
    expect(grants[0]).not.toMatch(/\bstatus\b/);
  });

  it("scopes all 8 policies explicitly to authenticated", () => {
    const policies = sql.match(/create policy [\s\S]*?;/g) ?? [];
    expect(policies.length).toBe(8);
    for (const policy of policies) {
      expect(policy).toMatch(/\bto authenticated\b/);
    }
  });
});
