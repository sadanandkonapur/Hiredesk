import { z } from "zod";

export const OPPORTUNITY_KINDS = [
  "full_time",
  "internship",
  "part_time",
  "freelance",
  "hackathon",
  "technical_challenge",
  "mentorship",
  "learning",
  "startup_collaboration",
  "cofounder",
] as const;
export type OpportunityKind = (typeof OPPORTUNITY_KINDS)[number];

export const OPPORTUNITY_KIND_LABELS: Record<OpportunityKind, string> = {
  full_time: "Full-time job",
  internship: "Internship",
  part_time: "Part-time",
  freelance: "Freelance",
  hackathon: "Hackathon",
  technical_challenge: "Technical challenge",
  mentorship: "Mentorship",
  learning: "Learning program",
  startup_collaboration: "Startup collaboration",
  cofounder: "Co-founder",
};

export const OPPORTUNITY_WORK_MODES = ["remote", "hybrid", "on_site"] as const;
export type OpportunityWorkMode = (typeof OPPORTUNITY_WORK_MODES)[number];

export const WORK_MODE_LABELS: Record<OpportunityWorkMode, string> = {
  remote: "Remote",
  hybrid: "Hybrid",
  on_site: "On-site",
};

export const APPLICATION_STATUSES = [
  "submitted",
  "under_review",
  "shortlisted",
  "interview",
  "offer",
  "hired",
  "rejected",
  "withdrawn",
] as const;
export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

export const APPLICATION_STATUS_LABELS: Record<ApplicationStatus, string> = {
  submitted: "Submitted",
  under_review: "Under review",
  shortlisted: "Shortlisted",
  interview: "Interview",
  offer: "Offer",
  hired: "Hired",
  rejected: "Rejected",
  withdrawn: "Withdrawn",
};

export const OPPORTUNITIES_PAGE_SIZE = 20;

export const applyToOpportunitySchema = z.object({
  opportunityId: z.uuid({ error: "Invalid opportunity." }),
  resumeId: z.union([z.literal(""), z.uuid({ error: "Select a valid resume." })]),
  coverNote: z
    .string()
    .trim()
    .max(2000, "Keep your cover note under 2000 characters."),
});

export type ApplyToOpportunityValues = z.infer<typeof applyToOpportunitySchema>;
