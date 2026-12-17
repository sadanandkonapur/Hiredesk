import type { EvidenceRow } from "@/services/evidence";
import type { PortfolioSettingsRow } from "@/services/portfolio";
import type { ResumeRow } from "@/services/resumes";

export interface CompletionSummaryInput {
  percent: number;
  done: number;
  total: number;
}

export interface DashboardNextStep {
  label: string;
  description: string;
  href: string;
}

export interface DashboardSummary {
  completionPercent: number;
  completionDone: number;
  completionTotal: number;
  evidence: {
    total: number;
    unverified: number;
    link_checked: number;
    verified: number;
  };
  resumes: {
    count: number;
    primaryFilename: string | null;
  };
  portfolio: {
    isPublic: boolean;
    handle: string | null;
  };
  nextSteps: DashboardNextStep[];
}

export function computeDashboardSummary(input: {
  completion: CompletionSummaryInput;
  evidence: EvidenceRow[];
  resumes: ResumeRow[];
  portfolio: PortfolioSettingsRow;
}): DashboardSummary {
  const counts = { total: input.evidence.length, unverified: 0, link_checked: 0, verified: 0 };
  for (const item of input.evidence) {
    counts[item.verification_status] += 1;
  }

  const primary = input.resumes.find((r) => r.is_primary) ?? null;

  const nextSteps: DashboardNextStep[] = [];
  if (input.completion.percent < 100) {
    nextSteps.push({
      label: "Complete your profile",
      description: `${input.completion.done} of ${input.completion.total} profile items completed.`,
      href: "/profile",
    });
  }
  if (input.resumes.length === 0) {
    nextSteps.push({
      label: "Upload a resume",
      description: "Store a PDF or DOCX resume privately in your workspace.",
      href: "/resumes",
    });
  }
  if (input.evidence.length === 0) {
    nextSteps.push({
      label: "Add Proof-of-Work evidence",
      description: "Link a project, repository, demo, or certificate to your passport.",
      href: "/evidence",
    });
  }
  if (!input.portfolio.handle) {
    nextSteps.push({
      label: "Choose a portfolio handle",
      description: "Set up your shareable portfolio link when you are ready.",
      href: "/portfolio",
    });
  }

  return {
    completionPercent: input.completion.percent,
    completionDone: input.completion.done,
    completionTotal: input.completion.total,
    evidence: counts,
    resumes: {
      count: input.resumes.length,
      primaryFilename: primary?.original_filename ?? null,
    },
    portfolio: {
      isPublic: input.portfolio.public_profile,
      handle: input.portfolio.handle,
    },
    nextSteps,
  };
}
