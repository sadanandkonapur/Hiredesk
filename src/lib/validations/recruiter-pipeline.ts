import { z } from "zod";
import type { ApplicationStatus } from "@/lib/validations/opportunities";
import { RECRUITER_SETTABLE_STATUSES } from "@/lib/validations/recruiter-applications";

export const PIPELINE_COLUMNS: readonly ApplicationStatus[] = [
  "submitted",
  "under_review",
  "shortlisted",
  "interview",
  "offer",
  "hired",
  "rejected",
  "withdrawn",
] as const;

export const addRecruiterNoteSchema = z.object({
  organizationId: z.string().uuid(),
  applicationId: z.string().uuid(),
  body: z.string().trim().min(1, "Note cannot be empty.").max(4000, "Note is too long."),
});

export type AddRecruiterNoteInput = z.infer<typeof addRecruiterNoteSchema>;

export const bulkUpdateApplicationStatusSchema = z.object({
  organizationId: z.string().uuid(),
  applicationIds: z
    .array(z.string().uuid())
    .min(1, "Select at least one application.")
    .max(50, "You can update up to 50 applications at once."),
  status: z.enum(RECRUITER_SETTABLE_STATUSES),
});

export type BulkUpdateApplicationStatusInput = z.infer<typeof bulkUpdateApplicationStatusSchema>;
