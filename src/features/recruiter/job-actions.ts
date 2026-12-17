"use server";

import { revalidatePath } from "next/cache";
import { requireAccess } from "@/lib/auth/guards";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { entryIdSchema, parsePreferredLocations } from "@/lib/validations/profile";
import {
  canManageOrgJobs,
  orgJobActionSchema,
  recruiterJobSchema,
} from "@/lib/validations/recruiter-jobs";
import { recordAuditEvent } from "@/services/audit";
import { loadActorOrgRole } from "@/services/organizations";
import {
  approveOrganizationAdmin,
  closeOrgJob,
  publishOrgJob,
  saveOrgJobDraft,
} from "@/services/recruiter-jobs";

export type RecruiterJobResult =
  | { status: "ok"; message: string }
  | { status: "error"; message: string };

const LOG_IN = "Log in to continue.";
const GENERIC_ERROR = "Something went wrong. Try again.";

async function currentUser() {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return { supabase, user };
}

export async function saveOrgJobAction(raw: unknown): Promise<RecruiterJobResult> {
  const { supabase, user } = await currentUser();
  if (!user) return { status: "error", message: LOG_IN };

  const parsed = recruiterJobSchema.safeParse(raw);
  if (!parsed.success) {
    return { status: "error", message: parsed.error.issues[0]?.message ?? "Check the job fields." };
  }

  const role = await loadActorOrgRole(supabase, parsed.data.organizationId, user.id);
  if (!role || !canManageOrgJobs(role)) {
    return { status: "error", message: "You do not have permission to manage jobs for this organization." };
  }

  const locs = parsePreferredLocations(parsed.data.locationsText);
  if (!locs.ok) return { status: "error", message: locs.message };

  const outcome = await saveOrgJobDraft(supabase, user.id, {
    id: parsed.data.id || undefined,
    organizationId: parsed.data.organizationId,
    kind: parsed.data.kind,
    title: parsed.data.title,
    summary: parsed.data.summary,
    description: parsed.data.description,
    work_mode: parsed.data.workMode,
    locations: locs.value,
    compensation_text: parsed.data.compensationText || null,
    deadline: parsed.data.deadline || null,
  });

  if (!outcome.ok) return { status: "error", message: GENERIC_ERROR };

  await recordAuditEvent({
    actorId: user.id,
    action: "job.draft_saved",
    entityType: "opportunity",
    entityId: outcome.id,
  });

  revalidatePath(`/recruiter/orgs/${parsed.data.organizationId}`);
  return { status: "ok", message: parsed.data.id ? "Job updated." : "Job draft created." };
}

export async function publishOrgJobAction(raw: unknown): Promise<RecruiterJobResult> {
  const { supabase, user } = await currentUser();
  if (!user) return { status: "error", message: LOG_IN };

  const parsed = orgJobActionSchema.safeParse(raw);
  if (!parsed.success) return { status: "error", message: "Invalid job." };

  const role = await loadActorOrgRole(supabase, parsed.data.organizationId, user.id);
  if (!role || !canManageOrgJobs(role)) {
    return { status: "error", message: "You do not have permission to publish jobs." };
  }

  const outcome = await publishOrgJob(supabase, parsed.data.organizationId, parsed.data.jobId);
  if (!outcome.ok) {
    if (outcome.kind === "unverified_org") {
      return {
        status: "error",
        message: "This organization must be verified by a platform admin before publishing jobs.",
      };
    }
    return { status: "error", message: GENERIC_ERROR };
  }

  await recordAuditEvent({
    actorId: user.id,
    action: "job.published",
    entityType: "opportunity",
    entityId: parsed.data.jobId,
  });

  revalidatePath(`/recruiter/orgs/${parsed.data.organizationId}`);
  revalidatePath("/opportunities");
  return { status: "ok", message: "Job published to Opportunity Radar." };
}

export async function closeOrgJobAction(raw: unknown): Promise<RecruiterJobResult> {
  const { supabase, user } = await currentUser();
  if (!user) return { status: "error", message: LOG_IN };

  const parsed = orgJobActionSchema.safeParse(raw);
  if (!parsed.success) return { status: "error", message: "Invalid job." };

  const role = await loadActorOrgRole(supabase, parsed.data.organizationId, user.id);
  if (!role || !canManageOrgJobs(role)) {
    return { status: "error", message: "You do not have permission to close jobs." };
  }

  const ok = await closeOrgJob(supabase, parsed.data.organizationId, parsed.data.jobId);
  if (!ok) return { status: "error", message: GENERIC_ERROR };

  await recordAuditEvent({
    actorId: user.id,
    action: "job.closed",
    entityType: "opportunity",
    entityId: parsed.data.jobId,
  });

  revalidatePath(`/recruiter/orgs/${parsed.data.organizationId}`);
  revalidatePath("/opportunities");
  return { status: "ok", message: "Job closed. Existing applications are preserved." };
}

export async function approveOrganizationAdminAction(rawId: unknown): Promise<RecruiterJobResult> {
  const access = await requireAccess("admin");
  if (!access.ok || !access.snapshot.userId) {
    return { status: "error", message: "Platform admin access is required." };
  }

  const parsed = entryIdSchema.safeParse({ id: rawId });
  if (!parsed.success) return { status: "error", message: "Invalid organization." };

  const ok = await approveOrganizationAdmin(parsed.data.id);
  if (!ok) return { status: "error", message: GENERIC_ERROR };

  await recordAuditEvent({
    actorId: access.snapshot.userId,
    action: "organization.verified_by_admin",
    entityType: "organization",
    entityId: parsed.data.id,
  });

  revalidatePath("/admin");
  revalidatePath("/recruiter");
  return { status: "ok", message: "Organization approved for job publishing." };
}
