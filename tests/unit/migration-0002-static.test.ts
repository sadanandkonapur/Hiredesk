import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Static checks on migration 0002 (profile core). These catch regressions before SQL reaches a
 * database. They do not replace the live RLS tests in tests/rls, which run against Postgres.
 */
const sql = readFileSync(
  path.resolve(process.cwd(), "supabase/migrations/20261210130000_profile_core.sql"),
  "utf8",
);

// Comments can contain ";" and words like "grant". Strip them before splitting into statements.
const code = sql.replace(/--[^\n]*/g, "");

function statementsMatching(pattern: RegExp): string[] {
  return code
    .split(";")
    .map((statement) => statement.trim())
    .filter((statement) => pattern.test(statement));
}

describe("migration 0002 static checks", () => {
  it("creates exactly the two new tables", () => {
    const created = [...sql.matchAll(/create table public\.(\w+)/g)].map((match) => match[1]);
    expect(created.sort()).toEqual(["educations", "work_experiences"]);
  });

  it.each(["educations", "work_experiences"])("enables RLS on public.%s", (table) => {
    expect(code).toContain(`alter table public.${table} enable row level security`);
  });

  it("revokes all client privileges on the new tables before granting the minimum", () => {
    expect(sql).toMatch(/revoke all on public\.educations, public\.work_experiences from anon, authenticated/);
  });

  it("grants no table privilege to anon", () => {
    const anonGrants = statementsMatching(/^grant\s/i).filter((statement) => /\bto\s+[^;]*\banon\b/i.test(statement));
    expect(anonGrants).toEqual([]);
  });

  it("never allows a client to update user_id on the new tables", () => {
    const updateGrants = statementsMatching(/^grant update \(/i).filter((statement) =>
      /on public\.(educations|work_experiences)/.test(statement),
    );
    expect(updateGrants.length).toBeGreaterThan(0);
    for (const grant of updateGrants) {
      expect(grant).not.toMatch(/\buser_id\b/);
    }
  });

  it("never grants a client update on platform_role or the owner key", () => {
    const profileUpdateGrants = statementsMatching(/^grant update \(/i).filter((statement) =>
      /on public\.profiles/.test(statement),
    );
    for (const grant of profileUpdateGrants) {
      expect(grant).not.toMatch(/platform_role|\bid\b/);
    }
  });

  it("gives every policy an explicit role", () => {
    const policies = statementsMatching(/create policy/i);
    expect(policies.length).toBeGreaterThan(0);
    for (const policy of policies) {
      expect(policy).toMatch(/to authenticated/);
    }
  });

  it("wraps auth.uid() in a select so Postgres evaluates it once per statement", () => {
    for (const policy of statementsMatching(/create policy/i)) {
      if (/auth\.uid\(\)/.test(policy)) {
        expect(policy).not.toMatch(/(?<!select )auth\.uid\(\)/);
      }
    }
  });

  it("checks ownership on every policy of the new tables", () => {
    const entityPolicies = statementsMatching(/create policy/i).filter((statement) =>
      /on public\.(educations|work_experiences)/.test(statement),
    );
    expect(entityPolicies).toHaveLength(8);
    for (const policy of entityPolicies) {
      expect(policy).toMatch(/\(select auth\.uid\(\)\) = user_id/);
    }
  });

  it("creates a private photo bucket with a size limit and an image-only allowlist", () => {
    expect(code).toMatch(/insert into storage\.buckets/);
    expect(code).toMatch(/'profile-photos', 'profile-photos', false, 2097152/);
    expect(code).toMatch(/array\['image\/jpeg', 'image\/png', 'image\/webp'\]/);
    expect(code).not.toMatch(/'profile-photos',\s*'profile-photos',\s*true/);
  });

  it("limits every storage policy to the owner's folder in the profile-photos bucket", () => {
    const storagePolicies = statementsMatching(/create policy/i).filter((statement) => /on storage\.objects/.test(statement));
    expect(storagePolicies).toHaveLength(4);
    for (const policy of storagePolicies) {
      expect(policy).toMatch(/bucket_id = 'profile-photos'/);
      expect(policy).toMatch(/\(storage\.foldername\(name\)\)\[1\] = \(select auth\.uid\(\)\)::text/);
      expect(policy).toMatch(/to authenticated/);
    }
  });

  it("grants no storage policy to anon or to the public role", () => {
    const storagePolicies = statementsMatching(/create policy/i).filter((statement) => /on storage\.objects/.test(statement));
    for (const policy of storagePolicies) {
      expect(policy).not.toMatch(/to (anon|public)\b/);
    }
  });

  it("uses the shared updated_at trigger on both new tables", () => {
    expect(code).toMatch(/create trigger educations_set_updated_at[\s\S]*?execute function public\.set_updated_at/);
    expect(code).toMatch(/create trigger work_experiences_set_updated_at[\s\S]*?execute function public\.set_updated_at/);
  });

  it("does not add a security definer function in this migration", () => {
    expect(code).not.toMatch(/security definer/i);
  });
});
