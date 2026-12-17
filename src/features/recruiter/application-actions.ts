"use server";

import { revalidatePath } from "next/cache";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { updateApplicationStatusSchema } from "@/lib/validations/recruiter-applications";
import { canManageOrgJobs } from "@/lib/validations/recruiter-jobs";
import { recordAuditEvent } from "@/services/audit";
import { loadActorOrgRole } from "@/services/organizations";
import { updateApplicationStatusByRecruiter } from "@/services/recruiter-applications";

export type RecruiterApplicationResult =
  | { status: "ok"; message: string }
  | { status: "error"; message: string };

export async function updateApplicationStatusAction(
  raw: unknown,
): Promise<RecruiterApplicationResult> {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { status: "error", message: "Log in to continue." };

  const parsed = updateApplicationStatusSchema.safeParse(raw);
  if (!parsed.success) {
    return { status: "error", message: parsed.error.issues[0]?.message ?? "Invalid status update." };
  }

  const role = await loadActorOrgRole(supabase, parsed.data.organizationId, user.id);
  if (!role || !canManageOrgJobs(role)) {
    return { status: "error", message: "You do not have permission to update application status." };
  }

  const ok = await updateApplicationStatusByRecruiter(
    supabase,
    user.id,
    parsed.data.organizationId,
    parsed.data.applicationId,
    parsed.data.status,
    parsed.data.note || null,
  );
  if (!ok) return { status: "error", message: "Could not update application status." };

  await recordAuditEvent({
    actorId: user.id,
    action: "application.status_updated_by_recruiter",
    entityType: "application",
    entityId: parsed.data.applicationId,
    metadata: { status: parsed.data.status },
  });

  revalidatePath(`/recruiter/orgs/${parsed.data.organizationId}`);
  revalidatePath(`/recruiter/orgs/${parsed.data.organizationId}/applications/${parsed.data.applicationId}`);
  return { status: "ok", message: "Application status updated and applicant notified." };
}
