import { z } from "zod";
import type { EvidenceVerificationStatus } from "@/lib/validations/evidence";

export const FORBIDDEN_PROTECTED_ATTRIBUTES = [
  "gender",
  "religion",
  "caste",
  "age",
  "photo",
  "race",
  "ethnicity",
  "marital_status",
  "nationality",
  "disability",
] as const;

export function containsProtectedAttribute(text: string): boolean {
  const lower = text.toLowerCase();
  return FORBIDDEN_PROTECTED_ATTRIBUTES.some((term) =>
    new RegExp(`\\b${term.replace("_", "[ _]")}\\b`, "i").test(lower),
  );
}

export const REQUIREMENT_IMPORTANCES = ["must_have", "nice_to_have"] as const;
export type RequirementImportance = (typeof REQUIREMENT_IMPORTANCES)[number];

export const REQUIREMENT_MATCH_STATUSES = [
  "met",
  "partially_met",
  "not_met",
  "unknown",
] as const;
export type RequirementMatchStatus = (typeof REQUIREMENT_MATCH_STATUSES)[number];

export const jobRequirementSchema = z.object({
  id: z.string().min(1),
  label: z.string().trim().min(1).max(120),
  importance: z.enum(REQUIREMENT_IMPORTANCES),
  ambiguous: z.boolean().default(false),
  confirmed: z.boolean().default(false),
});

export type JobRequirement = z.infer<typeof jobRequirementSchema>;

export interface CandidateMatchInput {
  skills: string[] | null;
  evidence: Array<{
    id: string;
    title: string;
    verification_status: EvidenceVerificationStatus;
    skillNames: string[];
  }> | null;
}

export interface RequirementBreakdownItem {
  requirementId: string;
  label: string;
  importance: RequirementImportance;
  status: RequirementMatchStatus;
  evidence: Array<{
    id: string;
    title: string;
    verification_status: EvidenceVerificationStatus;
  }>;
}

export interface DeterministicMatchResult {
  breakdown: RequirementBreakdownItem[];
  confirmedMustHavesMet: number;
  confirmedMustHavesTotal: number;
  missingMustHaves: Array<{
    requirementId: string;
    label: string;
    suggestedEvidenceType: string;
  }>;
}

export function evaluateDeterministicMatch(
  requirements: JobRequirement[],
  candidate: CandidateMatchInput,
): DeterministicMatchResult {
  const confirmed = requirements.filter((r) => r.confirmed);
  const hasSkillsData = Array.isArray(candidate.skills);
  const normalizedSkills = new Set(
    (candidate.skills ?? []).map((s) => s.trim().toLowerCase()),
  );
  const evidenceList = candidate.evidence ?? [];

  const breakdown: RequirementBreakdownItem[] = confirmed.map((req) => {
    const key = req.label.trim().toLowerCase();
    const matchingEvidence = evidenceList
      .filter(
        (ev) =>
          ev.skillNames.some((s) => s.trim().toLowerCase() === key) ||
          ev.title.toLowerCase().includes(key),
      )
      .map((ev) => ({
        id: ev.id,
        title: ev.title,
        verification_status: ev.verification_status,
      }));

    if (!hasSkillsData && evidenceList.length === 0) {
      return {
        requirementId: req.id,
        label: req.label,
        importance: req.importance,
        status: "unknown",
        evidence: [],
      };
    }

    const hasSkill = normalizedSkills.has(key);
    let status: RequirementMatchStatus;
    if (hasSkill && matchingEvidence.length > 0) {
      status = "met";
    } else if (hasSkill || matchingEvidence.length > 0) {
      status = "partially_met";
    } else {
      status = "not_met";
    }

    return {
      requirementId: req.id,
      label: req.label,
      importance: req.importance,
      status,
      evidence: matchingEvidence,
    };
  });

  const mustHaves = breakdown.filter((b) => b.importance === "must_have");
  const confirmedMustHavesMet = mustHaves.filter((b) => b.status === "met").length;
  const missingMustHaves = mustHaves
    .filter((b) => b.status === "not_met")
    .map((b) => ({
      requirementId: b.requirementId,
      label: b.label,
      suggestedEvidenceType: "github_repo or portfolio_item",
    }));

  return {
    breakdown,
    confirmedMustHavesMet,
    confirmedMustHavesTotal: mustHaves.length,
    missingMustHaves,
  };
}

export const explanationClaimSchema = z.object({
  requirementId: z.string().min(1),
  text: z.string().trim().min(1).max(400),
});

export type ExplanationClaim = z.infer<typeof explanationClaimSchema>;

export function validateExplanationClaims(
  claims: ExplanationClaim[],
  breakdown: RequirementBreakdownItem[],
): { validClaims: ExplanationClaim[]; flaggedForReview: boolean } {
  const allowedIds = new Set(breakdown.map((b) => b.requirementId));
  const validClaims = claims.filter(
    (c) => allowedIds.has(c.requirementId) && !containsProtectedAttribute(c.text),
  );
  return {
    validClaims,
    flaggedForReview: validClaims.length !== claims.length,
  };
}

export function generateInterviewQuestions(breakdown: RequirementBreakdownItem[]): string[] {
  return breakdown
    .filter((b) => b.status === "not_met" || b.status === "unknown" || b.status === "partially_met")
    .slice(0, 5)
    .map(
      (b) =>
        `Can you walk us through a concrete example of your hands-on work with ${b.label}?`,
    );
}

export const compareCandidatesSchema = z.object({
  applicationIds: z.array(z.string().uuid()).min(1).max(4),
});
