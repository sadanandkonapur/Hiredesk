import { z } from "zod";

export const DEFAULT_TIMEZONE = "Asia/Kolkata";
export const INTERVIEW_FORMATS = ["video", "phone", "onsite"] as const;
export const INTERVIEW_STATUSES = ["scheduled", "completed", "cancelled"] as const;
export const INTERVIEW_OUTCOMES = ["strong_yes", "yes", "neutral", "no"] as const;

export type InterviewFormat = (typeof INTERVIEW_FORMATS)[number];
export type InterviewStatus = (typeof INTERVIEW_STATUSES)[number];
export type InterviewOutcome = (typeof INTERVIEW_OUTCOMES)[number];

export const scheduleInterviewSchema = z.object({
  organizationId: z.string().uuid(),
  applicationId: z.string().uuid(),
  scheduledAtUtc: z.string().datetime({ message: "Provide a valid ISO UTC timestamp." }),
  durationMinutes: z.number().int().min(15).max(240).default(45),
  format: z.enum(INTERVIEW_FORMATS),
  locationOrLink: z.string().trim().min(1, "Location or meeting link is required.").max(500),
  interviewerIds: z.array(z.string().uuid()).max(10).default([]),
});

export type ScheduleInterviewInput = z.infer<typeof scheduleInterviewSchema>;

export const addInterviewFeedbackSchema = z.object({
  organizationId: z.string().uuid(),
  interviewId: z.string().uuid(),
  outcome: z.enum(INTERVIEW_OUTCOMES),
  notes: z.string().trim().min(1, "Feedback notes cannot be empty.").max(4000),
});

export type AddInterviewFeedbackInput = z.infer<typeof addInterviewFeedbackSchema>;

export function hasTimeOverlap(
  aStartIso: string,
  aDurationMin: number,
  bStartIso: string,
  bDurationMin: number,
): boolean {
  const aStart = Date.parse(aStartIso);
  const bStart = Date.parse(bStartIso);
  if (Number.isNaN(aStart) || Number.isNaN(bStart)) return false;
  const aEnd = aStart + aDurationMin * 60_000;
  const bEnd = bStart + bDurationMin * 60_000;
  return aStart < bEnd && bStart < aEnd;
}

export function formatInterviewTime(isoUtc: string, timeZone = DEFAULT_TIMEZONE): string {
  const date = new Date(isoUtc);
  if (Number.isNaN(date.getTime())) return isoUtc;
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone,
  }).format(date);
}
