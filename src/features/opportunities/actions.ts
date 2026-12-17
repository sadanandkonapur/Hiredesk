"use server";

import { revalidatePath } from "next/cache";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { applyToOpportunitySchema } from "@/lib/validations/opportunities";
import { entryIdSchema } from "@/lib/validations/profile";
import {
  markNotificationRead,
  submitApplication,
  withdrawApplication,
} from "@/services/applications";
import { recordAuditEvent } from "@/services/audit";
import { toggleSavedOpportunity } from "@/services/opportunities";

export type OpportunityActionResult =
  | { status: "ok"; message: string; saved?: boolean }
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

export async function toggleSaveOpportunityAction(
  rawId: unknown,
): Promise<OpportunityActionResult> {
  const { supabase, user } = await currentUser();
  if (!user) return { status: "error", message: LOG_IN };

  const parsed = entryIdSchema.safeParse({ id: rawId });
  if (!parsed.success) return { status: "error", message: "Invalid opportunity." };

  const outcome = await toggleSavedOpportunity(supabase, user.id, parsed.data.id);
  if (!outcome.ok) return { status: "error", message: GENERIC_ERROR };

  revalidatePath("/opportunities");
  revalidatePath(`/opportunities/${parsed.data.id}`);
  revalidatePath("/applications");
  revalidatePath("/dashboard");
  return {
    status: "ok",
    saved: outcome.saved,
    message: outcome.saved ? "Saved to your list." : "Removed from saved.",
  };
}

export async function applyToOpportunityAction(raw: unknown): Promise<OpportunityActionResult> {
  const { supabase, user } = await currentUser();
  if (!user) return { status: "error", message: LOG_IN };

  const parsed = applyToOpportunitySchema.safeParse(raw);
  if (!parsed.success) {
    return {
      status: "error",
      message: parsed.error.issues[0]?.message ?? "Check your application details.",
    };
  }

  const outcome = await submitApplication(supabase, user.id, {
    opportunityId: parsed.data.opportunityId,
    resumeId: parsed.data.resumeId || null,
    coverNote: parsed.data.coverNote || null,
  });

  if (!outcome.ok) {
    if (outcome.kind === "not_published") {
      return { status: "error", message: "This opportunity is no longer accepting applications." };
    }
    if (outcome.kind === "invalid_resume") {
      return { status: "error", message: "The selected resume could not be found." };
    }
    return { status: "error", message: GENERIC_ERROR };
  }

  await recordAuditEvent({
    actorId: user.id,
    action: "application.submitted",
    entityType: "application",
    entityId: outcome.id,
    metadata: { already_submitted: outcome.alreadySubmitted },
  });

  revalidatePath(`/opportunities/${parsed.data.opportunityId}`);
  revalidatePath("/applications");
  revalidatePath("/notifications");
  revalidatePath("/dashboard");

  return {
    status: "ok",
    message: outcome.alreadySubmitted
      ? "You have already applied to this opportunity."
      : "Application submitted.",
  };
}

export async function withdrawApplicationAction(
  rawId: unknown,
): Promise<OpportunityActionResult> {
  const { supabase, user } = await currentUser();
  if (!user) return { status: "error", message: LOG_IN };

  const parsed = entryIdSchema.safeParse({ id: rawId });
  if (!parsed.success) return { status: "error", message: "Invalid application." };

  const outcome = await withdrawApplication(supabase, user.id, parsed.data.id);
  if (!outcome.ok) {
    if (outcome.kind === "already_withdrawn") {
      return { status: "error", message: "This application is already withdrawn." };
    }
    return { status: "error", message: GENERIC_ERROR };
  }

  await recordAuditEvent({
    actorId: user.id,
    action: "application.withdrawn",
    entityType: "application",
    entityId: parsed.data.id,
  });

  revalidatePath("/applications");
  revalidatePath("/notifications");
  revalidatePath("/dashboard");
  return { status: "ok", message: "Application withdrawn." };
}

export async function markNotificationReadAction(
  rawId: unknown,
): Promise<OpportunityActionResult> {
  const { supabase, user } = await currentUser();
  if (!user) return { status: "error", message: LOG_IN };

  const parsed = entryIdSchema.safeParse({ id: rawId });
  if (!parsed.success) return { status: "error", message: "Invalid notification." };

  const ok = await markNotificationRead(supabase, user.id, parsed.data.id);
  if (!ok) return { status: "error", message: GENERIC_ERROR };

  revalidatePath("/notifications");
  return { status: "ok", message: "Marked as read." };
}
