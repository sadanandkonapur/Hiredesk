import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import type { OpportunityRow } from "@/services/opportunities";
import type { RecruiterJobKind } from "@/lib/validations/recruiter-jobs";
import type { OpportunityWorkMode } from "@/lib/validations/opportunities";

function logFailure(event: string, error: { code?: string; name?: string } | null) {
  console.error(JSON.stringify({ event, code: error?.code ?? error?.name ?? "unknown" }));
}

export async function loadOrgJobs(
  supabase: SupabaseClient,
  organizationId: string,
): Promise<OpportunityRow[] | null> {
  const { data, error } = await supabase
    .from("opportunities")
    .select(
      "id, kind, title, summary, description, status, work_mode, locations, experience_min_years, experience_max_years, compensation_text, deadline, published_at, is_sample",
    )
    .eq("organization_id", organizationId)
    .order("created_at", { ascending: false });
  if (error) {
    logFailure("recruiter_jobs.load_failed", error);
    return null;
  }
  return (data ?? []) as OpportunityRow[];
}

export async function saveOrgJobDraft(
  supabase: SupabaseClient,
  userId: string,
  input: {
    id?: string;
    organizationId: string;
    kind: RecruiterJobKind;
    title: string;
    summary: string;
    description: string;
    work_mode: OpportunityWorkMode;
    locations: string[];
    compensation_text: string | null;
    deadline: string | null;
  },
): Promise<{ ok: true; id: string } | { ok: false }> {
  const fields = {
    kind: input.kind,
    title: input.title,
    summary: input.summary,
    description: input.description,
    work_mode: input.work_mode,
    locations: input.locations,
    compensation_text: input.compensation_text,
    deadline: input.deadline,
  };

  if (input.id) {
    const { data, error } = await supabase
      .from("opportunities")
      .update(fields)
      .eq("id", input.id)
      .eq("organization_id", input.organizationId)
      .select("id")
      .maybeSingle();
    if (error || !data) {
      logFailure("recruiter_jobs.update_failed", error);
      return { ok: false };
    }
    return { ok: true, id: data.id as string };
  }

  const { data, error } = await supabase
    .from("opportunities")
    .insert({
      ...fields,
      organization_id: input.organizationId,
      status: "draft",
      is_sample: false,
      created_by: userId,
    })
    .select("id")
    .single();
  if (error) {
    logFailure("recruiter_jobs.insert_failed", error);
    return { ok: false };
  }
  return { ok: true, id: data.id as string };
}

export async function publishOrgJob(
  supabase: SupabaseClient,
  organizationId: string,
  jobId: string,
): Promise<{ ok: true } | { ok: false; kind: "unverified_org" | "error" }> {
  const { data: org } = await supabase
    .from("organizations")
    .select("verification_status")
    .eq("id", organizationId)
    .maybeSingle();

  if (!org || org.verification_status !== "verified") {
    return { ok: false, kind: "unverified_org" };
  }

  const { error } = await supabase
    .from("opportunities")
    .update({ status: "published", published_at: new Date().toISOString() })
    .eq("id", jobId)
    .eq("organization_id", organizationId);
  if (error) {
    logFailure("recruiter_jobs.publish_failed", error);
    return { ok: false, kind: "error" };
  }
  return { ok: true };
}

export async function closeOrgJob(
  supabase: SupabaseClient,
  organizationId: string,
  jobId: string,
): Promise<boolean> {
  const { error } = await supabase
    .from("opportunities")
    .update({ status: "closed" })
    .eq("id", jobId)
    .eq("organization_id", organizationId);
  if (error) {
    logFailure("recruiter_jobs.close_failed", error);
    return false;
  }
  return true;
}

export interface PendingOrganizationRow {
  id: string;
  name: string;
  slug: string;
  website: string | null;
  created_at: string;
}

export async function loadPendingOrganizationsAdmin(): Promise<PendingOrganizationRow[] | null> {
  const admin = createAdminSupabaseClient();
  const { data, error } = await admin
    .from("organizations")
    .select("id, name, slug, website, created_at")
    .eq("verification_status", "unverified")
    .order("created_at", { ascending: true });
  if (error) {
    logFailure("admin.pending_orgs_failed", error);
    return null;
  }
  return (data ?? []) as PendingOrganizationRow[];
}

export async function approveOrganizationAdmin(organizationId: string): Promise<boolean> {
  const admin = createAdminSupabaseClient();
  const { error } = await admin
    .from("organizations")
    .update({ verification_status: "verified" })
    .eq("id", organizationId);
  if (error) {
    logFailure("admin.approve_org_failed", error);
    return false;
  }
  return true;
}
