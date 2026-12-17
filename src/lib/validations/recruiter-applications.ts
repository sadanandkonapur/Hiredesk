import { z } from "zod";

export const RECRUITER_SETTABLE_STATUSES = [
  "under_review",
  "shortlisted",
  "interview",
  "offer",
  "hired",
  "rejected",
] as const;
export type RecruiterSettableStatus = (typeof RECRUITER_SETTABLE_STATUSES)[number];

export const updateApplicationStatusSchema = z.object({
  organizationId: z.uuid({ error: "Invalid organization." }),
  applicationId: z.uuid({ error: "Invalid application." }),
  status: z.enum(RECRUITER_SETTABLE_STATUSES, { error: "Select a valid status." }),
  note: z.string().trim().max(500, "Keep the note under 500 characters.").optional(),
});
