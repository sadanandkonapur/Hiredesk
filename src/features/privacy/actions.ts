"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import {
  deleteAccountSchema,
  privacySettingsSchema,
  withdrawConsentSchema,
} from "@/lib/validations/privacy";
import { recordAuditEvent } from "@/services/audit";
import {
  deleteUserAccount,
  savePrivacySettings,
  withdrawConsent,
} from "@/services/privacy";

export type PrivacyActionResult =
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

export async function savePrivacySettingsAction(raw: unknown): Promise<PrivacyActionResult> {
  const { supabase, user } = await currentUser();
  if (!user) return { status: "error", message: LOG_IN };

  const parsed = privacySettingsSchema.safeParse(raw);
  if (!parsed.success) return { status: "error", message: "Invalid privacy settings." };

  const ok = await savePrivacySettings(supabase, user.id, {
    public_profile: parsed.data.publicProfile,
    discoverable_for_recruiters: parsed.data.discoverableForRecruiters,
    discoverable_for_collaborators: parsed.data.discoverableForCollaborators,
  });
  if (!ok) return { status: "error", message: GENERIC_ERROR };

  await recordAuditEvent({
    actorId: user.id,
    action: "privacy.settings_updated",
    entityType: "profile_settings",
    entityId: user.id,
    metadata: {
      public_profile: parsed.data.publicProfile,
      discoverable_for_recruiters: parsed.data.discoverableForRecruiters,
      discoverable_for_collaborators: parsed.data.discoverableForCollaborators,
    },
  });
  revalidatePath("/settings");
  revalidatePath("/portfolio");
  return { status: "ok", message: "Privacy settings saved." };
}

export async function withdrawConsentAction(raw: unknown): Promise<PrivacyActionResult> {
  const { supabase, user } = await currentUser();
  if (!user) return { status: "error", message: LOG_IN };

  const parsed = withdrawConsentSchema.safeParse(raw);
  if (!parsed.success) return { status: "error", message: "Invalid consent type." };

  const ok = await withdrawConsent(supabase, user.id, parsed.data.consentType);
  if (!ok) return { status: "error", message: GENERIC_ERROR };

  await recordAuditEvent({
    actorId: user.id,
    action: "consent.withdrawn",
    entityType: "consent",
    entityId: user.id,
    metadata: { consent_type: parsed.data.consentType },
  });
  revalidatePath("/settings");
  return { status: "ok", message: "Consent withdrawn." };
}

export async function deleteAccountAction(raw: unknown): Promise<PrivacyActionResult> {
  const { supabase, user } = await currentUser();
  if (!user) return { status: "error", message: LOG_IN };

  const parsed = deleteAccountSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      status: "error",
      message: parsed.error.issues[0]?.message ?? "Type DELETE to confirm.",
    };
  }

  const ok = await deleteUserAccount(supabase, user.id);
  if (!ok) return { status: "error", message: GENERIC_ERROR };

  await supabase.auth.signOut();
  redirect("/");
}
