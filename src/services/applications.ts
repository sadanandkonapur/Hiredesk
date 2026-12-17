import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { ApplicationStatus } from "@/lib/validations/opportunities";
import { loadResumeById } from "@/services/resumes";

export interface ApplicationEventRow {
  id: string;
  from_status: string | null;
  to_status: string;
  note: string | null;
  created_at: string;
}

export interface ApplicationRow {
  id: string;
  opportunity_id: string;
  opportunity_title: string;
  status: ApplicationStatus;
  cover_note: string | null;
  resume_id: string | null;
  resume_storage_path: string | null;
  submitted_at: string;
  withdrawn_at: string | null;
  events: ApplicationEventRow[];
}

export interface NotificationRow {
  id: string;
  type: string;
  title: string;
  body: string;
  link: string | null;
  read_at: string | null;
  created_at: string;
}

function logFailure(event: string, error: { code?: string; name?: string } | null) {
  console.error(JSON.stringify({ event, code: error?.code ?? error?.name ?? "unknown" }));
}

export async function submitApplication(
  supabase: SupabaseClient,
  userId: string,
  input: { opportunityId: string; resumeId: string | null; coverNote: string | null },
): Promise<
  | { ok: true; id: string; alreadySubmitted: boolean }
  | { ok: false; kind: "not_published" | "invalid_resume" | "error" }
> {
  // Idempotency: return existing application if already submitted for this pair.
  const { data: existing } = await supabase
    .from("applications")
    .select("id")
    .eq("opportunity_id", input.opportunityId)
    .eq("applicant_id", userId)
    .maybeSingle();

  if (existing) {
    return { ok: true, id: existing.id as string, alreadySubmitted: true };
  }

  // Verify target opportunity is published.
  const { data: opp, error: oppErr } = await supabase
    .from("opportunities")
    .select("id, title, status")
    .eq("id", input.opportunityId)
    .maybeSingle();

  if (oppErr || !opp || opp.status !== "published") {
    return { ok: false, kind: "not_published" };
  }

  // Snapshot resume storage path if a resume was selected.
  let resumeStoragePath: string | null = null;
  if (input.resumeId) {
    const resume = await loadResumeById(supabase, userId, input.resumeId);
    if (!resume) return { ok: false, kind: "invalid_resume" };
    resumeStoragePath = resume.storage_path;
  }

  const { data: inserted, error: insErr } = await supabase
    .from("applications")
    .insert({
      opportunity_id: input.opportunityId,
      applicant_id: userId,
      status: "submitted",
      cover_note: input.coverNote,
      resume_id: input.resumeId,
      resume_storage_path: resumeStoragePath,
    })
    .select("id")
    .single();

  if (insErr) {
    if (insErr.code === "23505") {
      const { data: retry } = await supabase
        .from("applications")
        .select("id")
        .eq("opportunity_id", input.opportunityId)
        .eq("applicant_id", userId)
        .maybeSingle();
      if (retry) return { ok: true, id: retry.id as string, alreadySubmitted: true };
    }
    logFailure("applications.insert_failed", insErr);
    return { ok: false, kind: "error" };
  }

  await supabase.from("application_events").insert({
    application_id: inserted.id,
    from_status: null,
    to_status: "submitted",
    actor_id: userId,
    note: "Application submitted.",
  });

  await supabase.from("notifications").insert({
    recipient_id: userId,
    type: "application_submitted",
    title: "Application submitted",
    body: `Your application for ${opp.title} has been recorded.`,
    link: "/applications",
  });

  return { ok: true, id: inserted.id as string, alreadySubmitted: false };
}

interface RawApp {
  id: string;
  opportunity_id: string;
  status: ApplicationStatus;
  cover_note: string | null;
  resume_id: string | null;
  resume_storage_path: string | null;
  submitted_at: string;
  withdrawn_at: string | null;
  opportunities: { title: string } | { title: string }[] | null;
  application_events?: ApplicationEventRow[];
}

export async function loadMyApplications(
  supabase: SupabaseClient,
  userId: string,
): Promise<ApplicationRow[] | null> {
  const { data, error } = await supabase
    .from("applications")
    .select(
      "id, opportunity_id, status, cover_note, resume_id, resume_storage_path, submitted_at, withdrawn_at, opportunities ( title ), application_events ( id, from_status, to_status, note, created_at )",
    )
    .eq("applicant_id", userId)
    .order("submitted_at", { ascending: false });

  if (error) {
    logFailure("applications.load_failed", error);
    return null;
  }

  return ((data ?? []) as RawApp[]).map((row) => {
    const opp = Array.isArray(row.opportunities) ? row.opportunities[0] : row.opportunities;
    return {
      id: row.id,
      opportunity_id: row.opportunity_id,
      opportunity_title: opp?.title ?? "Opportunity",
      status: row.status,
      cover_note: row.cover_note,
      resume_id: row.resume_id,
      resume_storage_path: row.resume_storage_path,
      submitted_at: row.submitted_at,
      withdrawn_at: row.withdrawn_at,
      events: (row.application_events ?? []).sort((a, b) =>
        a.created_at.localeCompare(b.created_at),
      ),
    };
  });
}

export async function withdrawApplication(
  supabase: SupabaseClient,
  userId: string,
  applicationId: string,
): Promise<{ ok: true } | { ok: false; kind: "not_found" | "already_withdrawn" | "error" }> {
  const { data: current, error: loadErr } = await supabase
    .from("applications")
    .select("id, status, opportunities ( title )")
    .eq("id", applicationId)
    .eq("applicant_id", userId)
    .maybeSingle();

  if (loadErr || !current) return { ok: false, kind: "not_found" };
  if (current.status === "withdrawn") return { ok: false, kind: "already_withdrawn" };

  const { error: updErr } = await supabase
    .from("applications")
    .update({ status: "withdrawn", withdrawn_at: new Date().toISOString() })
    .eq("id", applicationId)
    .eq("applicant_id", userId);

  if (updErr) {
    logFailure("applications.withdraw_failed", updErr);
    return { ok: false, kind: "error" };
  }

  await supabase.from("application_events").insert({
    application_id: applicationId,
    from_status: current.status,
    to_status: "withdrawn",
    actor_id: userId,
    note: "Withdrawn by applicant.",
  });

  const opp = Array.isArray(current.opportunities)
    ? current.opportunities[0]
    : (current.opportunities as { title: string } | null);

  await supabase.from("notifications").insert({
    recipient_id: userId,
    type: "application_withdrawn",
    title: "Application withdrawn",
    body: `You withdrew your application for ${opp?.title ?? "an opportunity"}.`,
    link: "/applications",
  });

  return { ok: true };
}

export async function loadNotifications(
  supabase: SupabaseClient,
  userId: string,
): Promise<NotificationRow[] | null> {
  const { data, error } = await supabase
    .from("notifications")
    .select("id, type, title, body, link, read_at, created_at")
    .eq("recipient_id", userId)
    .order("created_at", { ascending: false })
    .limit(50);

  if (error) {
    logFailure("notifications.load_failed", error);
    return null;
  }
  return (data ?? []) as NotificationRow[];
}

export async function markNotificationRead(
  supabase: SupabaseClient,
  userId: string,
  notificationId: string,
): Promise<boolean> {
  const { error } = await supabase
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("id", notificationId)
    .eq("recipient_id", userId)
    .is("read_at", null);
  if (error) {
    logFailure("notifications.mark_read_failed", error);
    return false;
  }
  return true;
}
