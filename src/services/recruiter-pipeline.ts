import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import type { ApplicationStatus } from "@/lib/validations/opportunities";
import type { OrgRole } from "@/lib/validations/organizations";
import { canManageOrgJobs } from "@/lib/validations/recruiter-jobs";
import type {
  AddRecruiterNoteInput,
  BulkUpdateApplicationStatusInput,
} from "@/lib/validations/recruiter-pipeline";
import { recordAuditEvent } from "@/services/audit";

export interface RecruiterNoteRow {
  id: string;
  application_id: string;
  author_id: string | null;
  body: string;
  created_at: string;
}

export interface JobPipelineApplicationRow {
  id: string;
  applicant_id: string | null;
  status: ApplicationStatus;
  submitted_at: string;
  updated_at: string;
}

export interface JobPipelineData {
  job: {
    id: string;
    title: string;
    status: string;
  };
  applications: JobPipelineApplicationRow[];
}

export async function loadJobPipeline(
  supabase: SupabaseClient,
  organizationId: string,
  jobId: string,
): Promise<JobPipelineData | null> {
  const { data: job, error: jobErr } = await supabase
    .from("opportunities")
    .select("id, title, status")
    .eq("id", jobId)
    .eq("organization_id", organizationId)
    .maybeSingle();

  if (jobErr || !job) return null;

  const { data: apps, error: appsErr } = await supabase
    .from("applications")
    .select("id, applicant_id, status, submitted_at, updated_at")
    .eq("opportunity_id", jobId)
    .order("updated_at", { ascending: false });

  if (appsErr) return null;

  return {
    job: {
      id: job.id as string,
      title: job.title as string,
      status: job.status as string,
    },
    applications: (apps ?? []).map((a) => ({
      id: a.id as string,
      applicant_id: (a.applicant_id as string | null) ?? null,
      status: a.status as ApplicationStatus,
      submitted_at: a.submitted_at as string,
      updated_at: a.updated_at as string,
    })),
  };
}

export async function loadRecruiterNotes(
  supabase: SupabaseClient,
  applicationId: string,
): Promise<RecruiterNoteRow[]> {
  const { data, error } = await supabase
    .from("recruiter_notes")
    .select("id, application_id, author_id, body, created_at")
    .eq("application_id", applicationId)
    .order("created_at", { ascending: false });

  if (error || !data) return [];
  return data as RecruiterNoteRow[];
}

export async function addRecruiterNote(
  supabase: SupabaseClient,
  actorId: string,
  input: AddRecruiterNoteInput,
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
    return { ok: false, message: "Only owners, admins, or recruiters can add notes." };
  }

  const { data: app } = await supabase
    .from("applications")
    .select("id, opportunities!inner(organization_id)")
    .eq("id", input.applicationId)
    .maybeSingle();

  if (!app) {
    return { ok: false, message: "Application not found." };
  }

  const oppRaw = app.opportunities as
    | { organization_id: string | null }
    | { organization_id: string | null }[];
  const opp = Array.isArray(oppRaw) ? oppRaw[0] : oppRaw;
  if (!opp || opp.organization_id !== input.organizationId) {
    return { ok: false, message: "Application does not belong to this organization." };
  }

  const { error } = await supabase.from("recruiter_notes").insert({
    application_id: input.applicationId,
    author_id: actorId,
    body: input.body,
  });

  if (error) {
    return { ok: false, message: "Could not save note." };
  }

  await recordAuditEvent({
    actorId,
    action: "recruiter.note_added",
    entityType: "application",
    entityId: input.applicationId,
    metadata: { organizationId: input.organizationId },
  });

  return { ok: true };
}

export async function bulkUpdateApplicationStatus(
  supabase: SupabaseClient,
  actorId: string,
  input: BulkUpdateApplicationStatusInput,
): Promise<{ ok: true; updatedCount: number } | { ok: false; message: string }> {
  const { data: membership } = await supabase
    .from("organization_members")
    .select("role")
    .eq("organization_id", input.organizationId)
    .eq("user_id", actorId)
    .eq("status", "active")
    .maybeSingle();

  const role = membership?.role as OrgRole | undefined;
  if (!role || !canManageOrgJobs(role)) {
    return {
      ok: false,
      message: "Only owners, admins, or recruiters can bulk-update application statuses.",
    };
  }

  const { data: apps, error: fetchErr } = await supabase
    .from("applications")
    .select("id, applicant_id, status, opportunities!inner(title, organization_id)")
    .in("id", input.applicationIds);

  if (fetchErr || !apps) {
    return { ok: false, message: "Could not load selected applications." };
  }

  const eligible = apps.filter((a) => {
    const oppRaw = a.opportunities as
      | { title: string; organization_id: string | null }
      | { title: string; organization_id: string | null }[];
    const opp = Array.isArray(oppRaw) ? oppRaw[0] : oppRaw;
    return opp?.organization_id === input.organizationId && a.status !== "withdrawn";
  });

  if (eligible.length === 0) {
    return { ok: false, message: "No eligible applications found for this organization." };
  }

  const eligibleIds = eligible.map((a) => a.id as string);
  const { error: updateErr } = await supabase
    .from("applications")
    .update({ status: input.status })
    .in("id", eligibleIds);

  if (updateErr) {
    return { ok: false, message: "Could not update application statuses." };
  }

  await supabase.from("application_events").insert(
    eligible.map((a) => ({
      application_id: a.id as string,
      from_status: a.status as string,
      to_status: input.status,
      actor_id: actorId,
    })),
  );

  const notifications = eligible
    .filter((a) => Boolean(a.applicant_id))
    .map((a) => {
      const oppRaw = a.opportunities as
        | { title: string; organization_id: string | null }
        | { title: string; organization_id: string | null }[];
      const opp = Array.isArray(oppRaw) ? oppRaw[0] : oppRaw;
      return {
        recipient_id: a.applicant_id as string,
        type: "application_status_changed",
        title: "Application status updated",
        body: `Your application for ${opp?.title ?? "a role"} is now ${input.status.replace("_", " ")}.`,
        link: "/applications",
      };
    });

  if (notifications.length > 0) {
    // Applicants own their notifications, so a recruiter session cannot insert them.
    await createAdminSupabaseClient().from("notifications").insert(notifications);
  }

  await recordAuditEvent({
    actorId,
    action: "application.bulk_status_updated",
    entityType: "organization",
    entityId: input.organizationId,
    metadata: { count: eligibleIds.length, status: input.status },
  });

  return { ok: true, updatedCount: eligibleIds.length };
}
