"use server";

import { revalidatePath } from "next/cache";
import { requireAccess } from "@/lib/auth/guards";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import {
  addRecruiterNoteSchema,
  bulkUpdateApplicationStatusSchema,
  type AddRecruiterNoteInput,
  type BulkUpdateApplicationStatusInput,
} from "@/lib/validations/recruiter-pipeline";
import {
  addRecruiterNote,
  bulkUpdateApplicationStatus,
} from "@/services/recruiter-pipeline";

export interface PipelineActionResult {
  status: "ok" | "error";
  message: string;
}

export async function addRecruiterNoteAction(
  input: AddRecruiterNoteInput,
): Promise<PipelineActionResult> {
  const access = await requireAccess("recruiter");
  if (!access.ok || !access.snapshot.userId) {
    return { status: "error", message: "Sign in as a recruiter to add notes." };
  }

  const parsed = addRecruiterNoteSchema.safeParse(input);
  if (!parsed.success) {
    return { status: "error", message: parsed.error.issues[0]?.message ?? "Invalid note." };
  }

  const supabase = await createServerSupabaseClient();
  const res = await addRecruiterNote(supabase, access.snapshot.userId, parsed.data);
  if (!res.ok) return { status: "error", message: res.message };

  revalidatePath(`/recruiter/orgs/${parsed.data.organizationId}/applications/${parsed.data.applicationId}`);
  return { status: "ok", message: "Internal note saved." };
}

export async function bulkUpdateApplicationStatusAction(
  input: BulkUpdateApplicationStatusInput,
): Promise<PipelineActionResult> {
  const access = await requireAccess("recruiter");
  if (!access.ok || !access.snapshot.userId) {
    return { status: "error", message: "Sign in as a recruiter to update applications." };
  }

  const parsed = bulkUpdateApplicationStatusSchema.safeParse(input);
  if (!parsed.success) {
    return { status: "error", message: parsed.error.issues[0]?.message ?? "Invalid bulk update." };
  }

  const supabase = await createServerSupabaseClient();
  const res = await bulkUpdateApplicationStatus(supabase, access.snapshot.userId, parsed.data);
  if (!res.ok) return { status: "error", message: res.message };

  revalidatePath(`/recruiter/orgs/${parsed.data.organizationId}`);
  return {
    status: "ok",
    message: `Updated ${res.updatedCount} application${res.updatedCount === 1 ? "" : "s"} to ${parsed.data.status}.`,
  };
}
