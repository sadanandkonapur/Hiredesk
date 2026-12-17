import type { OpportunityKind, OpportunityWorkMode } from "@/lib/validations/opportunities";

export interface MatchableCandidate {
  skills: string[];
  workPreferences: OpportunityWorkMode[];
  preferredLocations: string[];
}

export interface MatchableOpportunity {
  id: string;
  kind: OpportunityKind;
  work_mode: OpportunityWorkMode;
  locations: string[];
  requiredSkills: string[];
}

export interface RuleMatchBasis {
  opportunityId: string;
  score: number;
  matchedRules: string[];
  unmatchedRules: string[];
}

/**
 * Deterministic rule-based opportunity ranking.
 * Never uses sensitive attributes. The LLM may only explain these rules, never rank alone.
 */
export function rankOpportunitiesByRules(
  candidate: MatchableCandidate,
  opportunities: MatchableOpportunity[],
): RuleMatchBasis[] {
  const candidateSkills = new Set(candidate.skills.map((s) => s.trim().toLowerCase()));
  const candidateLocations = new Set(
    candidate.preferredLocations.map((l) => l.trim().toLowerCase()),
  );

  return opportunities
    .map((opp) => {
      const matchedRules: string[] = [];
      const unmatchedRules: string[] = [];
      let score = 0;

      const matchedSkills = opp.requiredSkills.filter((s) =>
        candidateSkills.has(s.trim().toLowerCase()),
      );
      if (opp.requiredSkills.length > 0) {
        if (matchedSkills.length > 0) {
          score += Math.round((matchedSkills.length / opp.requiredSkills.length) * 60);
          matchedRules.push(`Skills overlap: ${matchedSkills.join(", ")}`);
        } else {
          unmatchedRules.push("No listed required skills overlap yet");
        }
      }

      if (candidate.workPreferences.includes(opp.work_mode)) {
        score += 25;
        matchedRules.push(`Work mode matches (${opp.work_mode})`);
      } else if (candidate.workPreferences.length > 0) {
        unmatchedRules.push(`Work mode (${opp.work_mode}) outside your preferences`);
      }

      const locationHit = opp.locations.some((loc) =>
        candidateLocations.has(loc.trim().toLowerCase()),
      );
      if (locationHit) {
        score += 15;
        matchedRules.push("Preferred location matches");
      } else if (candidateLocations.size > 0 && opp.locations.length > 0) {
        unmatchedRules.push("Location outside your preferred locations");
      }

      return {
        opportunityId: opp.id,
        score,
        matchedRules,
        unmatchedRules,
      };
    })
    .sort((a, b) => b.score - a.score);
}
