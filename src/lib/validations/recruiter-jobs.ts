import { z } from "zod";
import { OPPORTUNITY_WORK_MODES } from "./opportunities";
import type { OrgRole } from "./organizations";
import { isCalendarDate } from "./profile";

export const RECRUITER_JOB_KINDS = ["full_time", "internship", "part_time", "freelance"] as const;
export type RecruiterJobKind = (typeof RECRUITER_JOB_KINDS)[number];

export function canManageOrgJobs(role: OrgRole): boolean {
  return role === "owner" || role === "admin" || role === "recruiter";
}

export const recruiterJobSchema = z.object({
  id: z.union([z.literal(""), z.uuid()]).optional(),
  organizationId: z.uuid({ error: "Invalid organization." }),
  kind: z.enum(RECRUITER_JOB_KINDS, { error: "Select a valid job type." }),
  title: z
    .string()
    .trim()
    .min(3, "Enter a job title (at least 3 characters).")
    .max(180, "Keep the title under 180 characters."),
  summary: z
    .string()
    .trim()
    .min(10, "Enter a short summary (at least 10 characters).")
    .max(500, "Keep the summary under 500 characters."),
  description: z
    .string()
    .trim()
    .min(20, "Enter a full description (at least 20 characters).")
    .max(8000, "Keep the description under 8000 characters."),
  workMode: z.enum(OPPORTUNITY_WORK_MODES, { error: "Select a work mode." }),
  locationsText: z.string(),
  compensationText: z
    .string()
    .trim()
    .max(160, "Keep compensation text under 160 characters."),
  deadline: z
    .string()
    .trim()
    .refine((v) => v === "" || isCalendarDate(v), "Use a valid date (YYYY-MM-DD)."),
});

export const orgJobActionSchema = z.object({
  organizationId: z.uuid({ error: "Invalid organization." }),
  jobId: z.uuid({ error: "Invalid job." }),
});

export type RecruiterJobValues = z.infer<typeof recruiterJobSchema>;
