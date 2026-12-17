import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import type { EvidenceType, EvidenceVerificationStatus } from "@/lib/validations/evidence";
import type { ApplicationStatus } from "@/lib/validations/opportunities";
import type { RecruiterSettableStatus } from "@/lib/validations/recruiter-applications";
import { recordAuditEvent } from "@/services/audit";
import { RESUMES_BUCKET } from "@/services/resumes";

export interface OrgApplicationListRow {
  id: string;
  opportunity_id: string;
  opportunity_title: string;
  applicant_id: string | null;
  status: ApplicationStatus;
  submitted_at: string;
}

export interface CandidateApplicationReview {
  application: {
    id: string;
    opportunity_id: string;
    opportunity_title: string;
    status: ApplicationStatus;
    cover_note: string | null;
    submitted_at: string;
    resume_signed_url: string | null;
  };
  candidate: {
    full_name: string | null;
    headline: string | null;
    about: string | null;
    location: string | null;
    github_url: string | null;
    portfolio_url: string | null;
  } | null;
  skills: Array<{ name: string; proficiency: string | null }>;
  projects: Array<{ id: string; title: string; role: string | null; description: string | null }>;
  evidence: Array<{
    id: string;
    title: string;
    evidence_type: EvidenceType;
    url: string | null;
    verification_status: EvidenceVerificationStatus;
  }>;
}

function logFailure(event: string, error: { code?: string; name?: string } | null) {
  console.error(JSON.stringify({ event, code: error?.code ?? error?.name ?? "unknown" }));
}

interface RawOrgApp {
  id: string;
  opportunity_id: string;
  applicant_id: string | null;
  status: ApplicationStatus;
  submitted_at: string;
  opportunities:
    | { title: string; organization_id: string | null }
    | { title: string; organization_id: string | null }[]
    | null;
}

export async function loadOrgApplications(
  supabase: SupabaseClient,
  organizationId: string,
): Promise<OrgApplicationListRow[] | null> {
  const { data, error } = await supabase
    .from("applications")
    .select("id, opportunity_id, applicant_id, status, submitted_at, opportunities!inner ( title, organization_id )")
    .eq("opportunities.organization_id", organizationId)
    .order("submitted_at", { ascending: false });

  if (error) {
    logFailure("recruiter_applications.load_failed", error);
    return null;
  }

  return ((data ?? []) as RawOrgApp[]).map((r) => {
    const opp = Array.isArray(r.opportunities) ? r.opportunities[0] : r.opportunities;
    return {
      id: r.id,
      opportunity_id: r.opportunity_id,
      opportunity_title: opp?.title ?? "Job",
      applicant_id: r.applicant_id,
      status: r.status,
      submitted_at: r.submitted_at,
    };
  });
}

/**
 * Loads a single candidate's application context after verifying org membership
 * via RLS on applications. Writes a recruiter.candidate_viewed audit entry on every view.
 */
export async function loadCandidateApplicationReview(
  supabase: SupabaseClient,
  actorId: string,
  organizationId: string,
  applicationId: string,
): Promise<CandidateApplicationReview | null> {
  const { data: app, error: appErr } = await supabase
    .from("applications")
    .select(
      "id, opportunity_id, applicant_id, status, cover_note, resume_storage_path, submitted_at, opportunities!inner ( title, organization_id )",
    )
    .eq("id", applicationId)
    .eq("opportunities.organization_id", organizationId)
    .maybeSingle();

  if (appErr || !app) return null;

  await recordAuditEvent({
    actorId,
    action: "recruiter.candidate_viewed",
    entityType: "application",
    entityId: applicationId,
    metadata: { organization_id: organizationId },
  });

  const opp = Array.isArray(app.opportunities)
    ? app.opportunities[0]
    : (app.opportunities as { title: string } | null);

  const admin = createAdminSupabaseClient();
  let resumeSignedUrl: string | null = null;
  if (app.resume_storage_path) {
    const { data: signed } = await admin.storage
      .from(RESUMES_BUCKET)
      .createSignedUrl(app.resume_storage_path, 120);
    resumeSignedUrl = signed?.signedUrl ?? null;
  }

  if (!app.applicant_id) {
    return {
      application: {
        id: app.id,
        opportunity_id: app.opportunity_id,
        opportunity_title: opp?.title ?? "Job",
        status: app.status as ApplicationStatus,
        cover_note: app.cover_note,
        submitted_at: app.submitted_at,
        resume_signed_url: resumeSignedUrl,
      },
      candidate: null,
      skills: [],
      projects: [],
      evidence: [],
    };
  }

  const [profRes, skillsRes, projRes, evRes] = await Promise.all([
    admin
      .from("profiles")
      .select("full_name, headline, about, location, github_url, portfolio_url")
      .eq("id", app.applicant_id)
      .maybeSingle(),
    admin
      .from("candidate_skills")
      .select("custom_name, proficiency, skills ( name )")
      .eq("user_id", app.applicant_id),
    admin
      .from("projects")
      .select("id, title, role, description")
      .eq("user_id", app.applicant_id),
    admin
      .from("evidence")
      .select("id, title, evidence_type, url, verification_status")
      .eq("user_id", app.applicant_id),
  ]);

  const skills = (skillsRes.data ?? []).map((s) => {
    const joined = Array.isArray(s.skills) ? s.skills[0] : (s.skills as { name: string } | null);
    return {
      name: joined?.name ?? (s.custom_name as string) ?? "",
      proficiency: (s.proficiency as string | null) ?? null,
    };
  });

  return {
    application: {
      id: app.id,
      opportunity_id: app.opportunity_id,
      opportunity_title: opp?.title ?? "Job",
      status: app.status as ApplicationStatus,
      cover_note: app.cover_note,
      submitted_at: app.submitted_at,
      resume_signed_url: resumeSignedUrl,
    },
    candidate: (profRes.data as CandidateApplicationReview["candidate"]) ?? null,
    skills,
    projects: (projRes.data ?? []) as CandidateApplicationReview["projects"],
    evidence: (evRes.data ?? []) as CandidateApplicationReview["evidence"],
  };
}

export async function updateApplicationStatusByRecruiter(
  supabase: SupabaseClient,
  actorId: string,
  organizationId: string,
  applicationId: string,
  nextStatus: RecruiterSettableStatus,
  note: string | null,
): Promise<boolean> {
  const { data: current } = await supabase
    .from("applications")
    .select("id, status, applicant_id, opportunities!inner ( title, organization_id )")
    .eq("id", applicationId)
    .eq("opportunities.organization_id", organizationId)
    .maybeSingle();

  if (!current) return false;

  const { error: updErr } = await supabase
    .from("applications")
    .update({ status: nextStatus })
    .eq("id", applicationId);
  if (updErr) {
    logFailure("recruiter_applications.status_update_failed", updErr);
    return false;
  }

  await supabase.from("application_events").insert({
    application_id: applicationId,
    from_status: current.status,
    to_status: nextStatus,
    actor_id: actorId,
    note,
  });

  if (current.applicant_id) {
    const opp = Array.isArray(current.opportunities)
      ? current.opportunities[0]
      : (current.opportunities as { title: string } | null);
    const admin = createAdminSupabaseClient();
    await admin.from("notifications").insert({
      recipient_id: current.applicant_id,
      type: "application_status_changed",
      title: "Application status updated",
      body: `Your application for ${opp?.title ?? "a role"} is now ${nextStatus.replace("_", " ")}.`,
      link: "/applications",
    });
  }

  return true;
}
