import { z } from "zod";

export const CONNECTION_STATUSES = [
  "pending",
  "accepted",
  "declined",
  "withdrawn",
  "blocked",
] as const;

export const REPORT_TARGET_TYPES = [
  "profile",
  "team",
  "challenge",
  "opportunity",
  "mentorship_request",
] as const;

export const MODERATION_ACTIONS = [
  "dismiss",
  "warn",
  "hide_content",
  "suspend_account",
] as const;

export const createTeamSchema = z.object({
  name: z.string().trim().min(2, "Team name is required.").max(120),
  description: z.string().trim().max(1000).optional(),
  visibility: z.enum(["private", "members_only"]).default("private"),
});

export type CreateTeamInput = z.infer<typeof createTeamSchema>;

export const reportSchema = z.object({
  targetType: z.enum(REPORT_TARGET_TYPES),
  targetId: z.string().uuid(),
  reasonCode: z.string().trim().min(2).max(60),
  details: z.string().trim().max(2000).optional(),
});

export type ReportInput = z.infer<typeof reportSchema>;

export const moderationActionSchema = z.object({
  reportId: z.string().uuid(),
  action: z.enum(MODERATION_ACTIONS),
});

export type ModerationActionInput = z.infer<typeof moderationActionSchema>;

export const communityPrivacySchema = z.object({
  discoverableCollaborator: z.boolean(),
  discoverableMentor: z.boolean(),
  discoverableCofounder: z.boolean(),
});

export type CommunityPrivacyInput = z.infer<typeof communityPrivacySchema>;

const REPORT_WINDOW_MS = 3_600_000;
const REPORT_MAX_PER_HOUR = 10;
const reportBuckets = new Map<string, number[]>();

export function checkReportRateLimit(actorId: string, nowMs = Date.now()): boolean {
  const cutoff = nowMs - REPORT_WINDOW_MS;
  const recent = (reportBuckets.get(actorId) ?? []).filter((t) => t > cutoff);
  if (recent.length >= REPORT_MAX_PER_HOUR) {
    reportBuckets.set(actorId, recent);
    return false;
  }
  recent.push(nowMs);
  reportBuckets.set(actorId, recent);
  return true;
}
