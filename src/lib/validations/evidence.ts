import { z } from "zod";
import { isCalendarDate } from "./profile";

export const EVIDENCE_TYPES = [
  "project",
  "github_repo",
  "live_demo",
  "certificate",
  "work_sample",
  "challenge",
  "contribution",
  "achievement",
] as const;
export type EvidenceType = (typeof EVIDENCE_TYPES)[number];

export const EVIDENCE_TYPE_LABELS: Record<EvidenceType, string> = {
  project: "Project",
  github_repo: "GitHub repository",
  live_demo: "Live demo",
  certificate: "Certificate",
  work_sample: "Work sample",
  challenge: "Challenge",
  contribution: "Open-source or team contribution",
  achievement: "Achievement",
};

export const EVIDENCE_VERIFICATION_STATUSES = [
  "unverified",
  "link_checked",
  "verified",
] as const;
export type EvidenceVerificationStatus = (typeof EVIDENCE_VERIFICATION_STATUSES)[number];

export const EVIDENCE_VISIBILITIES = ["private", "public"] as const;
export type EvidenceVisibility = (typeof EVIDENCE_VISIBILITIES)[number];

export const EVIDENCE_TITLE_MAX = 160;
export const EVIDENCE_DESCRIPTION_MAX = 2000;
export const EVIDENCE_URL_MAX = 300;
export const EVIDENCE_SKILLS_MAX = 10;

/**
 * Product truth: labels never imply verification when status is unverified.
 */
export function evidenceStatusLabel(
  status: EvidenceVerificationStatus,
  verifiedByName?: string | null,
): string {
  if (status === "verified") {
    return verifiedByName ? `Verified by ${verifiedByName}` : "Verified";
  }
  if (status === "link_checked") {
    return "Link checked (not verified)";
  }
  return "Your claim, unverified";
}

function isHttpOrHttpsUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export const evidenceSchema = z.object({
  id: z.union([z.literal(""), z.uuid()]).optional(),
  title: z
    .string()
    .trim()
    .min(1, "Enter a title for this evidence.")
    .max(EVIDENCE_TITLE_MAX, `Keep the title under ${EVIDENCE_TITLE_MAX} characters.`),
  description: z
    .string()
    .trim()
    .max(
      EVIDENCE_DESCRIPTION_MAX,
      `Keep the description under ${EVIDENCE_DESCRIPTION_MAX} characters.`,
    ),
  evidenceType: z.enum(EVIDENCE_TYPES, { error: "Select an evidence type." }),
  url: z
    .string()
    .trim()
    .min(1, "Enter a link URL to this evidence.")
    .max(EVIDENCE_URL_MAX, `Keep the URL under ${EVIDENCE_URL_MAX} characters.`)
    .refine(isHttpOrHttpsUrl, "Enter a valid http:// or https:// URL."),
  occurredOn: z
    .string()
    .trim()
    .refine((v) => v === "" || isCalendarDate(v), "Use a valid date (YYYY-MM-DD)."),
  visibility: z.enum(EVIDENCE_VISIBILITIES, { error: "Select private or public." }),
  skillIds: z
    .array(z.uuid())
    .max(EVIDENCE_SKILLS_MAX, `Select at most ${EVIDENCE_SKILLS_MAX} skills.`),
});

export type EvidenceFormValues = z.infer<typeof evidenceSchema>;
