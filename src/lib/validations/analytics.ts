import { z } from "zod";

export const ANALYTICS_EVENT_NAMES = [
  "opportunity_viewed",
  "application_submitted",
  "status_changed",
  "interview_scheduled",
  "profile_published",
  "report_filed",
] as const;

export type AnalyticsEventName = (typeof ANALYTICS_EVENT_NAMES)[number];

export const analyticsEventSchema = z.object({
  eventName: z.enum(ANALYTICS_EVENT_NAMES),
  entityType: z.string().trim().min(1).max(60),
  entityId: z.string().uuid().optional(),
  properties: z
    .object({
      status: z.string().max(40).optional(),
      kind: z.string().max(40).optional(),
      organizationId: z.string().uuid().optional(),
    })
    .strict()
    .default({}),
});

export type AnalyticsEventInput = z.infer<typeof analyticsEventSchema>;

export const MIN_TIME_TO_STAGE_SAMPLE = 5;

export function computeTimeToStageHours(
  durationsHours: number[],
): { averageHours: number; sampleSize: number } | null {
  const valid = durationsHours.filter((d) => Number.isFinite(d) && d >= 0);
  if (valid.length < MIN_TIME_TO_STAGE_SAMPLE) {
    return null;
  }
  const sum = valid.reduce((acc, v) => acc + v, 0);
  return {
    averageHours: Math.round((sum / valid.length) * 10) / 10,
    sampleSize: valid.length,
  };
}

function escapeCsvCell(value: string | number): string {
  const raw = String(value);
  const safe = /^[=+\-@]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function buildOrgAggregateCsv(
  rows: Array<{ title: string; status: string; applications: number; shortlisted: number; hired: number }>,
): string {
  const header = ["Job", "Status", "Applications", "Shortlisted", "Hired"]
    .map(escapeCsvCell)
    .join(",");
  const body = rows.map((r) =>
    [r.title, r.status, r.applications, r.shortlisted, r.hired].map(escapeCsvCell).join(","),
  );
  return [header, ...body].join("\n");
}

export function escapeHtml(input: string): string {
  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export const SCHEDULED_JOB_NAMES = [
  "daily_profile_snapshot",
  "expired_invitations",
  "deadline_closure",
  "notification_digest",
  "retention_cleanup",
] as const;

export type ScheduledJobName = (typeof SCHEDULED_JOB_NAMES)[number];
