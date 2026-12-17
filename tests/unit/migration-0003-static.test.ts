import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const sql = readFileSync(
  resolve(process.cwd(), "supabase/migrations/20261210140000_skills_projects.sql"),
  "utf8",
);

describe("migration 0003 static checks", () => {
  it("enables RLS on every new table", () => {
    for (const table of ["skills", "candidate_skills", "soft_skills", "projects"]) {
      expect(sql).toContain(`alter table public.${table} enable row level security;`);
    }
  });

  it("revokes anon and authenticated access before granting minimums", () => {
    expect(sql).toMatch(
      /revoke all on public\.skills, public\.candidate_skills, public\.soft_skills, public\.projects\s+from anon, authenticated;/,
    );
  });

  it("never grants user_id or source for update", () => {
    const grants = sql.match(/grant update \([^)]+\)[\s\S]*?;/g) ?? [];
    expect(grants.length).toBeGreaterThanOrEqual(3);
    for (const grant of grants) {
      expect(grant).not.toMatch(/\buser_id\b/);
      expect(grant).not.toMatch(/\bsource\b/);
    }
  });

  it("seeds canonical skills and enforces catalog-or-custom invariant", () => {
    expect(sql).toContain("insert into public.skills (name, slug, category) values");
    expect(sql).toContain("candidate_skills_catalog_or_custom");
  });

  it("scopes every policy explicitly to authenticated", () => {
    const policies = sql.match(/create policy [\s\S]*?;/g) ?? [];
    expect(policies.length).toBe(13);
    for (const policy of policies) {
      expect(policy).toMatch(/\bto authenticated\b/);
    }
  });
});
