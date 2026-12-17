import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  containsProtectedAttribute,
  evaluateDeterministicMatch,
  validateExplanationClaims,
  type JobRequirement,
} from "@/lib/validations/talent-discovery";

const sql = readFileSync(
  resolve(process.cwd(), "supabase/migrations/20261211210000_ai_talent_discovery.sql"),
  "utf8",
);

const sampleRequirements: JobRequirement[] = [
  { id: "r1", label: "PostgreSQL", importance: "must_have", ambiguous: false, confirmed: true },
  { id: "r2", label: "TypeScript", importance: "must_have", ambiguous: false, confirmed: true },
  { id: "r3", label: "Unconfirmed Skill", importance: "must_have", ambiguous: true, confirmed: false },
];

describe("Phase 7 AI Talent Discovery deterministic matching, fairness, and RLS", () => {
  it("uses only confirmed requirements and preserves evidence verification labels", () => {
    const res = evaluateDeterministicMatch(sampleRequirements, {
      skills: ["PostgreSQL"],
      evidence: [
        {
          id: "e1",
          title: "PostgreSQL Indexing Repo",
          verification_status: "link_checked",
          skillNames: ["PostgreSQL"],
        },
      ],
    });

    expect(res.breakdown).toHaveLength(2);
    expect(res.breakdown[0]?.status).toBe("met");
    expect(res.breakdown[0]?.evidence[0]?.verification_status).toBe("link_checked");
    expect(res.breakdown[1]?.status).toBe("not_met");
    expect(res.confirmedMustHavesMet).toBe(1);
    expect(res.missingMustHaves).toHaveLength(1);
  });

  it("marks absent candidate data as unknown, never not_met", () => {
    const res = evaluateDeterministicMatch(sampleRequirements, {
      skills: null,
      evidence: null,
    });

    expect(res.breakdown.every((b) => b.status === "unknown")).toBe(true);
    expect(res.missingMustHaves).toHaveLength(0);
  });

  it("removes unsourced or protected-attribute explanation claims and flags for review", () => {
    const res = evaluateDeterministicMatch(sampleRequirements, {
      skills: ["PostgreSQL"],
      evidence: [],
    });

    const validated = validateExplanationClaims(
      [
        { requirementId: "r1", text: "Candidate listed PostgreSQL." },
        { requirementId: "hallucinated-id", text: "Candidate has 10 years of Go." },
        { requirementId: "r2", text: "Candidate age suggests junior level." },
      ],
      res.breakdown,
    );

    expect(validated.validClaims).toHaveLength(1);
    expect(validated.flaggedForReview).toBe(true);
  });

  it("detects protected attributes in text", () => {
    expect(containsProtectedAttribute("Filter by gender or religion")).toBe(true);
    expect(containsProtectedAttribute("Requires PostgreSQL and React")).toBe(false);
  });

  it("enables org-only RLS on job_requirements and candidate_match_runs", () => {
    expect(sql).toMatch(/alter table public\.job_requirements enable row level security/i);
    expect(sql).toMatch(/alter table public\.candidate_match_runs enable row level security/i);
    const policies = sql.match(/create policy [\s\S]*?;/g) ?? [];
    expect(policies.length).toBe(4);
    for (const p of policies) {
      expect(p).toMatch(/\bto authenticated\b/);
    }
  });
});
