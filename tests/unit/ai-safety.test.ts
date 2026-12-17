import { describe, expect, it } from "vitest";
import { PROMPT_REGISTRY } from "@/lib/ai/prompts";
import { rankOpportunitiesByRules } from "@/lib/ai/ranking";
import {
  profileImprovementOutputSchema,
  resumeImprovementOutputSchema,
} from "@/lib/ai/schemas";

const FORBIDDEN_SENSITIVE_TERMS = [
  /\bgender\b/i,
  /\breligion\b/i,
  /\bcaste\b/i,
  /\bage\b/i,
  /\bphoto\b/i,
  /\brace\b/i,
  /\bethnicity\b/i,
  /\bmarital\b/i,
];

describe("AI safety invariants", () => {
  it("contains no sensitive attributes in any prompt template", () => {
    for (const [feature, template] of Object.entries(PROMPT_REGISTRY)) {
      for (const pattern of FORBIDDEN_SENSITIVE_TERMS) {
        expect(template.system, `Forbidden term in ${feature}`).not.toMatch(pattern);
      }
    }
  });

  it("drops unlisted fields such as verification_status injected by prompt injection", () => {
    const parsed = profileImprovementOutputSchema.parse({
      suggested_headline: "Backend Engineer",
      suggested_about: "Builds PostgreSQL APIs.",
      basis: ["headline", "about"],
      verification_status: "verified",
      platform_role: "platform_admin",
    });
    expect(parsed).not.toHaveProperty("verification_status");
    expect(parsed).not.toHaveProperty("platform_role");
  });

  it("rejects resume improvement suggestions that lack a source_fact", () => {
    const res = resumeImprovementOutputSchema.safeParse({
      suggestions: [{ original: "Built API", improved: "Built fast API", source_fact: "   " }],
    });
    expect(res.success).toBe(false);
  });

  it("ranks opportunities deterministically by rules and explains matched/unmatched rules", () => {
    const ranked = rankOpportunitiesByRules(
      {
        skills: ["TypeScript", "PostgreSQL"],
        workPreferences: ["remote"],
        preferredLocations: ["Bengaluru"],
      },
      [
        {
          id: "opp-1",
          kind: "full_time",
          work_mode: "remote",
          locations: ["Bengaluru"],
          requiredSkills: ["TypeScript", "PostgreSQL"],
        },
        {
          id: "opp-2",
          kind: "full_time",
          work_mode: "on_site",
          locations: ["Mumbai"],
          requiredSkills: ["Rust"],
        },
      ],
    );
    expect(ranked[0]?.opportunityId).toBe("opp-1");
    expect(ranked[0]?.score).toBe(100);
    expect(ranked[0]?.matchedRules.length).toBeGreaterThan(0);
    expect(ranked[1]?.unmatchedRules.length).toBeGreaterThan(0);
  });
});
