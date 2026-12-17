import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const sql = readFileSync(
  resolve(process.cwd(), "supabase/migrations/20261211120000_public_portfolio.sql"),
  "utf8",
);

describe("migration 0006 static checks", () => {
  it("enables RLS on profile_settings with owner-only authenticated policies", () => {
    expect(sql).toContain("alter table public.profile_settings enable row level security;");
    const policies = sql.match(/create policy [\s\S]*?;/g) ?? [];
    expect(policies.length).toBe(4);
    for (const policy of policies) {
      expect(policy).toMatch(/\bto authenticated\b/);
    }
  });

  it("defines get_public_portfolio as security definer with empty search_path", () => {
    expect(sql).toContain("create or replace function public.get_public_portfolio(p_handle text)");
    expect(sql).toContain("security definer");
    expect(sql).toContain("set search_path = ''");
  });

  it("never exposes resumes or email in get_public_portfolio", () => {
    const fnStart = sql.indexOf("create or replace function public.get_public_portfolio");
    const fnBody = sql.slice(fnStart);
    expect(fnBody).not.toMatch(/\bresumes\b/);
    expect(fnBody).not.toMatch(/\bemail\b/);
    expect(fnBody).not.toMatch(/\bphone\b/);
  });
});
