import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { candidateDiscoveryQuerySchema } from "@/lib/validations/recruiter-discovery";

const sql = readFileSync(
  resolve(process.cwd(), "supabase/migrations/20261211190000_candidate_discovery.sql"),
  "utf8",
);

describe("candidate discovery validation and RPC migration", () => {
  it("accepts valid discovery filters and rejects protected attributes", () => {
    expect(
      candidateDiscoveryQuerySchema.safeParse({
        skill: "PostgreSQL",
        location: "Bengaluru",
        workMode: "remote",
        verificationStatus: "verified",
        hasPortfolio: true,
        page: 1,
        pageSize: 12,
      }).success,
    ).toBe(true);

    // Strict schema rejects protected attributes like gender/age/religion
    expect(
      candidateDiscoveryQuerySchema.safeParse({
        skill: "PostgreSQL",
        gender: "female",
      }).success,
    ).toBe(false);
  });

  it("enforces opt-in discoverable_by_recruiters = true and revokes anon/public", () => {
    expect(sql).toMatch(/ps\.discoverable_by_recruiters\s*=\s*true/i);
    expect(sql).toMatch(/security definer/i);
    expect(sql).toMatch(/set search_path = ''/i);
    expect(sql).toMatch(/revoke all on function public\.search_discoverable_candidates[\s\S]*from public, anon/i);
  });
});
