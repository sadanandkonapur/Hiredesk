import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const sql = readFileSync(
  resolve(process.cwd(), "supabase/migrations/20261211160000_org_jobs.sql"),
  "utf8",
);

describe("migration 0010 static checks", () => {
  it("enforces verified-org check before publishing and never grants delete on opportunities", () => {
    expect(sql).toContain("opportunities_publish_requires_verified_org");
    expect(sql).toContain("verification_status");
    expect(sql).not.toMatch(/grant delete on public\.opportunities to authenticated/);
  });
});
