"use server";

import { revalidatePath } from "next/cache";
import type { z } from "zod";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { evidenceSchema } from "@/lib/validations/evidence";
import { entryIdSchema } from "@/lib/validations/profile";
import { recordAuditEvent } from "@/services/audit";
import { deleteEvidence, saveEvidence } from "@/services/evidence";

export type EvidenceActionResult =
  | { status: "ok"; message: string }
  | { status: "error"; message: string; fieldErrors?: Record<string, string> };

const LOG_IN = "Log in to continue.";
const GENERIC_ERROR = "Something went wrong. Try again.";
const NOT_FOUND = "This evidence entry could not be found. It may have been deleted.";

function fieldErrorsFrom(error: z.ZodError): Record<string, string> {
  const fieldErrors: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    if (!fieldErrors[key]) fieldErrors[key] = issue.message;
  }
  return fieldErrors;
}

async function currentUser() {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return { supabase, user };
}

/**
 * Creates or updates an evidence entry. Never accepts or modifies verification_status:
 * all user-submitted evidence starts as 'unverified'.
 */
export async function saveEvidenceAction(raw: unknown): Promise<EvidenceActionResult> {
  const { supabase, user } = await currentUser();
  if (!user) return { status: "error", message: LOG_IN };

  const parsed = evidenceSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      status: "error",
      message: "Check the highlighted fields.",
      fieldErrors: fieldErrorsFrom(parsed.error),
    };
  }

  const outcome = await saveEvidence(supabase, user.id, {
    id: parsed.data.id || undefined,
    title: parsed.data.title,
    description: parsed.data.description || null,
    evidence_type: parsed.data.evidenceType,
    url: parsed.data.url,
    occurred_on: parsed.data.occurredOn || null,
    visibility: parsed.data.visibility,
    skillIds: parsed.data.skillIds,
  });

  if (!outcome.ok) {
    return { status: "error", message: outcome.kind === "not_found" ? NOT_FOUND : GENERIC_ERROR };
  }

  await recordAuditEvent({
    actorId: user.id,
    action: "evidence.saved",
    entityType: "evidence",
    entityId: outcome.data.id,
    metadata: {
      evidence_type: parsed.data.evidenceType,
      visibility: parsed.data.visibility,
      skill_count: parsed.data.skillIds.length,
    },
  });
  revalidatePath("/evidence");
  return { status: "ok", message: parsed.data.id ? "Evidence updated." : "Evidence added." };
}

export async function deleteEvidenceAction(rawId: unknown): Promise<EvidenceActionResult> {
  const { supabase, user } = await currentUser();
  if (!user) return { status: "error", message: LOG_IN };

  const parsed = entryIdSchema.safeParse({ id: rawId });
  if (!parsed.success) return { status: "error", message: NOT_FOUND };

  const outcome = await deleteEvidence(supabase, user.id, parsed.data.id);
  if (!outcome.ok) {
    return { status: "error", message: outcome.kind === "not_found" ? NOT_FOUND : GENERIC_ERROR };
  }

  await recordAuditEvent({
    actorId: user.id,
    action: "evidence.deleted",
    entityType: "evidence",
    entityId: parsed.data.id,
  });
  revalidatePath("/evidence");
  return { status: "ok", message: "Evidence deleted." };
}
