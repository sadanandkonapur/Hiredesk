import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const sql = readFileSync(
  resolve(process.cwd(), "supabase/migrations/20261211150000_organizations.sql"),
  "utf8",
);

describe("migration 0009 static checks", () => {
  it("enables RLS on organizations, organization_members, and organization_invitations", () => {
    for (const table of [
      "organizations",
      "organization_members",
      "organization_invitations",
    ]) {
      expect(sql).toContain(`alter table public.${table} enable row level security;`);
    }
  });

  it("defines security-definer membership helpers with fixed search_path and owner constraint trigger", () => {
    expect(sql).toContain("create or replace function public.is_org_member");
    expect(sql).toContain("create or replace function public.has_org_role");
    expect(sql).toContain("set search_path = ''");
    expect(sql).toContain("create constraint trigger org_must_have_owner");
  });

  it("never grants verification_status for update to authenticated", () => {
    const grants = sql.match(/grant update \([^)]+\) on public\.organizations to authenticated;/g) ?? [];
    expect(grants.length).toBe(1);
    expect(grants[0]).not.toMatch(/\bverification_status\b/);
  });
});
