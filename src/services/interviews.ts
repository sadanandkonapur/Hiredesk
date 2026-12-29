import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import {
  formatInterviewTime,
  hasTimeOverlap,
  type AddInterviewFeedbackInput,
  type InterviewFormat,
  type InterviewOutcome,
  type InterviewStatus,
  type ScheduleInterviewInput,
} from "@/lib/validations/interviews";
import type { OrgRole } from "@/lib/validations/organizations";
import { canManageOrgJobs } from "@/lib/validations/recruiter-jobs";
import { recordAuditEvent } from "@/services/audit";

export interface InterviewRow {
  id: string;
  application_id: string;
  organization_id: string;
  scheduled_at: string;
  duration_minutes: number;
  format: InterviewFormat;
  location_or_link: string;
  interviewer_ids: string[];
  status: InterviewStatus;
  created_at: string;
}

export interface InterviewFeedbackRow {
  id: string;
  interview_id: string;
  author_id: string | null;
  outcome: InterviewOutcome;
  notes: string;
  created_at: string;
}

export async function loadApplicationInterviews(
  supabase: SupabaseClient,
  applicationId: string,
): Promise<InterviewRow[]> {
  const { data, error } = await supabase
    .from("interviews")
    .select(
      "id, application_id, organization_id, scheduled_at, duration_minutes, format, location_or_link, interviewer_ids, status, created_at",
    )
    .eq("application_id", applicationId)
    .order("scheduled_at", { ascending: false });

  if (error || !data) return [];
  return data as InterviewRow[];
}

export async function scheduleInterview(
  supabase: SupabaseClient,
  actorId: string,
  input: ScheduleInterviewInput,
): Promise<{ ok: true; conflictWarning: string | null } | { ok: false; message: string }> {
  const { data: membership } = await supabase
    .from("organization_members")
    .select("role")
    .eq("organization_id", input.organizationId)
    .eq("user_id", actorId)
    .eq("status", "active")
    .maybeSingle();

  const role = membership?.role as OrgRole | undefined;
  if (!role || !canManageOrgJobs(role)) {
    return { ok: false, message: "Only owners, admins, or recruiters can schedule interviews." };
  }

  const interviewers = input.interviewerIds.length > 0 ? input.interviewerIds : [actorId];

  // Conflict detection: warns when an interviewer already has an overlapping interview, never blocks.
  let conflictWarning: string | null = null;
  const { data: existing } = await supabase
    .from("interviews")
    .select("id, scheduled_at, duration_minutes, interviewer_ids")
    .eq("organization_id", input.organizationId)
    .eq("status", "scheduled");

  if (existing && existing.length > 0) {
    const overlapping = existing.some((row) => {
      const rowInterviewers = (row.interviewer_ids as string[] | null) ?? [];
      const sharesInterviewer = rowInterviewers.some((id) => interviewers.includes(id));
      return (
        sharesInterviewer &&
        hasTimeOverlap(
          input.scheduledAtUtc,
          input.durationMinutes,
          row.scheduled_at as string,
          Number(row.duration_minutes ?? 45),
        )
      );
    });
    if (overlapping) {
      conflictWarning =
        "Warning: one or more interviewers already have an overlapping scheduled interview.";
    }
  }

  const { data: app } = await supabase
    .from("applications")
    .select("id, applicant_id, opportunities!inner(title, organization_id)")
    .eq("id", input.applicationId)
    .maybeSingle();

  if (!app) return { ok: false, message: "Application not found." };
  const oppRaw = app.opportunities as
    | { title: string; organization_id: string | null }
    | { title: string; organization_id: string | null }[];
  const opp = Array.isArray(oppRaw) ? oppRaw[0] : oppRaw;
  if (!opp || opp.organization_id !== input.organizationId) {
    return { ok: false, message: "Application does not belong to this organization." };
  }

  const { data: inserted, error } = await supabase
    .from("interviews")
    .insert({
      application_id: input.applicationId,
      organization_id: input.organizationId,
      scheduled_at: input.scheduledAtUtc,
      duration_minutes: input.durationMinutes,
      format: input.format,
      location_or_link: input.locationOrLink,
      interviewer_ids: interviewers,
      created_by: actorId,
    })
    .select("id")
    .single();

  if (error || !inserted) {
    return { ok: false, message: "Could not schedule interview." };
  }

  if (app.applicant_id) {
    const summary = `${opp.title}: ${formatInterviewTime(input.scheduledAtUtc)} IST, ${input.durationMinutes} minutes, ${input.format}.`;
    const withPlace = `${summary} Location or link: ${input.locationOrLink}`;
    // Applicants own their notifications, so a recruiter session cannot insert them.
    await createAdminSupabaseClient().from("notifications").insert({
      recipient_id: app.applicant_id as string,
      type: "interview_scheduled",
      title: "Interview scheduled",
      // The column holds 500 characters. Never cut a meeting link in half.
      body:
        withPlace.length <= 500
          ? withPlace
          : `${summary} Contact the recruiter for the location or link.`,
      link: "/applications",
    });
  }

  await recordAuditEvent({
    actorId,
    action: "interview.scheduled",
    entityType: "interview",
    entityId: inserted.id as string,
    metadata: { organizationId: input.organizationId, applicationId: input.applicationId },
  });

  return { ok: true, conflictWarning };
}

export async function addInterviewFeedback(
  supabase: SupabaseClient,
  actorId: string,
  input: AddInterviewFeedbackInput,
): Promise<{ ok: true } | { ok: false; message: string }> {
  const { data: membership } = await supabase
    .from("organization_members")
    .select("role")
    .eq("organization_id", input.organizationId)
    .eq("user_id", actorId)
    .eq("status", "active")
    .maybeSingle();

  const role = membership?.role as OrgRole | undefined;
  if (!role || !canManageOrgJobs(role)) {
    return { ok: false, message: "Only owners, admins, or recruiters can add feedback." };
  }

  const { error } = await supabase.from("interview_feedback").insert({
    interview_id: input.interviewId,
    author_id: actorId,
    outcome: input.outcome,
    notes: input.notes,
  });

  if (error) return { ok: false, message: "Could not save interview feedback." };

  await recordAuditEvent({
    actorId,
    action: "interview.feedback_added",
    entityType: "interview",
    entityId: input.interviewId,
    metadata: { organizationId: input.organizationId, outcome: input.outcome },
  });

  return { ok: true };
}
