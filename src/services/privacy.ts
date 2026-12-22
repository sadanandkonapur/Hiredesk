import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { recordAuditEvent } from "@/services/audit";
import { loadEvidenceList } from "@/services/evidence";
import { writeOwnProfileSettings } from "@/services/profile-settings";
import { loadEducations, loadProfileDetails, loadWorkExperiences } from "@/services/profile";
import { loadResumes, RESUMES_BUCKET } from "@/services/resumes";
import {
  loadCandidateSkills,
  loadProjects,
  loadSoftSkills,
} from "@/services/skills-projects";

const PHOTOS_BUCKET = "profile-photos";

export interface PrivacySettingsRow {
  public_profile: boolean;
  discoverable_for_recruiters: boolean;
  discoverable_for_collaborators: boolean;
}

export interface ConsentRow {
  id: string;
  /** Matches `consents.purpose` in the database (account | profile_publishing | ai_processing). */
  purpose: string;
  version: string;
  granted_at: string;
  withdrawn_at: string | null;
}

function logFailure(event: string, error: { code?: string; name?: string } | null) {
  console.error(JSON.stringify({ event, code: error?.code ?? error?.name ?? "unknown" }));
}

export async function loadPrivacySettings(
  supabase: SupabaseClient,
  userId: string,
): Promise<{ settings: PrivacySettingsRow; consents: ConsentRow[] } | null> {
  const [settingsRes, consentsRes] = await Promise.all([
    supabase
      .from("profile_settings")
      .select("public_profile, discoverable_for_recruiters, discoverable_for_collaborators")
      .eq("user_id", userId)
      .maybeSingle(),
    supabase
      .from("consents")
      .select("id, purpose, version, granted_at, withdrawn_at")
      .eq("user_id", userId)
      .order("granted_at", { ascending: false }),
  ]);

  if (settingsRes.error) {
    logFailure("privacy.settings_load_failed", settingsRes.error);
    return null;
  }
  if (consentsRes.error) {
    logFailure("privacy.consents_load_failed", consentsRes.error);
    return null;
  }

  return {
    settings: (settingsRes.data as PrivacySettingsRow | null) ?? {
      public_profile: false,
      discoverable_for_recruiters: false,
      discoverable_for_collaborators: false,
    },
    consents: (consentsRes.data ?? []) as ConsentRow[],
  };
}

export async function savePrivacySettings(
  supabase: SupabaseClient,
  userId: string,
  input: PrivacySettingsRow,
): Promise<boolean> {
  const { error } = await writeOwnProfileSettings(supabase, userId, input);
  if (error) {
    logFailure("privacy.settings_save_failed", error);
    return false;
  }
  return true;
}

export async function withdrawConsent(
  supabase: SupabaseClient,
  userId: string,
  purpose: string,
): Promise<boolean> {
  const { error } = await supabase
    .from("consents")
    .update({ withdrawn_at: new Date().toISOString() })
    .eq("user_id", userId)
    .eq("purpose", purpose)
    .is("withdrawn_at", null);
  if (error) {
    logFailure("privacy.consent_withdraw_failed", error);
    return false;
  }
  return true;
}

/**
 * Generates a JSON export of the signed-in user's own records and file list.
 * All queries run under the user's session with RLS and explicit user_id filters.
 */
export async function buildUserDataExport(supabase: SupabaseClient, userId: string) {
  const [
    profile,
    privacy,
    educations,
    workExperiences,
    skills,
    softSkills,
    projects,
    resumes,
    evidence,
  ] = await Promise.all([
    loadProfileDetails(supabase, userId),
    loadPrivacySettings(supabase, userId),
    loadEducations(supabase, userId),
    loadWorkExperiences(supabase, userId),
    loadCandidateSkills(supabase, userId),
    loadSoftSkills(supabase, userId),
    loadProjects(supabase, userId),
    loadResumes(supabase, userId),
    loadEvidenceList(supabase, userId),
  ]);

  const files: Array<{ bucket: string; path: string; filename?: string }> = [];
  if (profile?.photoPath) {
    files.push({ bucket: PHOTOS_BUCKET, path: profile.photoPath });
  }
  for (const r of resumes ?? []) {
    files.push({
      bucket: RESUMES_BUCKET,
      path: r.storage_path,
      filename: r.original_filename,
    });
  }

  return {
    exported_at: new Date().toISOString(),
    user_id: userId,
    profile,
    settings: privacy?.settings ?? null,
    consents: privacy?.consents ?? [],
    educations: educations ?? [],
    work_experiences: workExperiences ?? [],
    skills: skills ?? [],
    soft_skills: softSkills ?? [],
    projects: projects ?? [],
    resumes: resumes ?? [],
    evidence: evidence ?? [],
    files,
  };
}

/**
 * Deletes the user's stored files, writes a non-personal audit event, and
 * deletes the auth user via the service role (cascading profile tables).
 */
export async function deleteUserAccount(
  supabase: SupabaseClient,
  userId: string,
): Promise<boolean> {
  const [profile, resumes] = await Promise.all([
    loadProfileDetails(supabase, userId),
    loadResumes(supabase, userId),
  ]);

  const admin = createAdminSupabaseClient();
  let filesRemoved = 0;

  if (profile?.photoPath && profile.photoPath.startsWith(`${userId}/`)) {
    const { error } = await admin.storage.from(PHOTOS_BUCKET).remove([profile.photoPath]);
    if (!error) filesRemoved += 1;
  }

  const resumePaths = (resumes ?? [])
    .map((r) => r.storage_path)
    .filter((p) => p.startsWith(`${userId}/`));
  if (resumePaths.length > 0) {
    const { error } = await admin.storage.from(RESUMES_BUCKET).remove(resumePaths);
    if (!error) filesRemoved += resumePaths.length;
  }

  // Detach any applications: remove personal fields and set 90-day purge timestamp.
  const ninetyDaysOut = new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toISOString();
  await admin
    .from("applications")
    .update({
      applicant_id: null,
      cover_note: null,
      resume_id: null,
      resume_storage_path: null,
      deletion_due_at: ninetyDaysOut,
    })
    .eq("applicant_id", userId);

  // Record audit event with no personal content before deleting auth user.
  await recordAuditEvent({
    actorId: null,
    action: "account.deleted",
    entityType: "account",
    entityId: null,
    metadata: { files_removed: filesRemoved },
  });

  const { error: deleteErr } = await admin.auth.admin.deleteUser(userId);
  if (deleteErr) {
    logFailure("account.delete_failed", deleteErr);
    return false;
  }

  return true;
}
