import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Static checks on the migration text. These catch the most damaging regressions
 * (a table without RLS, a grant on platform_role) before SQL reaches a database.
 * They do not replace the live RLS tests in tests/rls, which run against Postgres.
 */
const sql = readFileSync(
  path.resolve(process.cwd(), "supabase/migrations/20261210120000_auth_profiles.sql"),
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

describe("migration 0001 static checks", () => {
  it.each(["profiles", "consents", "audit_logs"])("enables RLS on public.%s", (table) => {
    expect(sql).toContain(`alter table public.${table} enable row level security`);
  });

  it("creates the three expected tables and nothing else", () => {
    const created = [...sql.matchAll(/create table public\.(\w+)/g)].map((match) => match[1]);
    expect(created.sort()).toEqual(["audit_logs", "consents", "profiles"]);
  });

  it("never grants platform_role to a client role", () => {
    const grants = statementsMatching(/^grant\s/i);
    for (const grant of grants) {
      if (/\bto\s+(anon|authenticated)\b/i.test(grant) || /\bon\s+public\.profiles\b/i.test(grant)) {
        expect(grant, `grant mentions platform_role: ${grant}`).not.toMatch(/platform_role/);
      }
    }
  });

  it("grants profile updates only on editable columns", () => {
    const update = statementsMatching(/^grant update \(/i).find((statement) => /on public\.profiles/.test(statement));
    expect(update).toBeDefined();
    expect(update).toContain("full_name, headline, primary_role, onboarded_at");
  });

  it("grants audit_logs to client roles read-only; writes are service-role only", () => {
    const clientAuditGrants = statementsMatching(/^grant\s/i).filter(
      (statement) => /audit_logs/.test(statement) && /\bto\s+(anon|authenticated)\b/i.test(statement),
    );
    expect(clientAuditGrants.length).toBeGreaterThan(0);
    for (const grant of clientAuditGrants) {
      expect(grant).not.toMatch(/insert|update|delete/i);
      expect(grant).not.toMatch(/\banon\b/);
    }
  });

  it("revokes all client privileges before granting the minimum", () => {
    expect(sql).toMatch(/revoke all on public\.profiles, public\.consents, public\.audit_logs\s+from anon, authenticated/);
  });

  it("has no insert or delete policy on audit_logs", () => {
    const auditPolicies = statementsMatching(/create policy/i).filter((statement) => /on public\.audit_logs/.test(statement));
    expect(auditPolicies.length).toBeGreaterThan(0);
    for (const policy of auditPolicies) {
      expect(policy).toMatch(/for select/);
    }
  });

  it("wraps auth.uid() in a select so Postgres evaluates it once per statement", () => {
    const policies = statementsMatching(/create policy/i);
    for (const policy of policies) {
      if (/auth\.uid\(\)/.test(policy)) {
        expect(policy).not.toMatch(/(?<!select )auth\.uid\(\)/);
      }
    }
  });

  it("gives every policy an explicit role", () => {
    const policies = statementsMatching(/create policy/i);
    expect(policies.length).toBeGreaterThan(0);
    for (const policy of policies) {
      expect(policy).toMatch(/to (authenticated|anon)/);
    }
  });

  it("sets an empty search_path on every security definer function", () => {
    const definer = code.match(/security definer[\s\S]*?\$\$;/gi) ?? [];
    expect(definer.length).toBe(1);
    expect(definer[0]).toMatch(/set search_path = ''/);
  });
});
