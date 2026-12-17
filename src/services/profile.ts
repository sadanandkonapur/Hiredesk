import "server-only";
import type { User } from "@supabase/supabase-js";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import type { createServerSupabaseClient } from "@/lib/supabase/server";
import type { PlatformRole, PrimaryRole, ProfileState } from "@/lib/permissions/access";

/**
 * Profile data access for the individual workspace.
 *
 * Every function takes the signed-in user's own Supabase client, so RLS applies to each query.
 * Queries also filter by user id, as a second check. Nothing here logs personal content.
 */

type UserSupabase = Awaited<ReturnType<typeof createServerSupabaseClient>>;

type AuthProfileRow = {
  platform_role: PlatformRole;
  primary_role: PrimaryRole;
  onboarded_at: string | null;
};

/**
 * Creates a profiles row for an auth user who signed up before the signup trigger existed,
 * or whose trigger insert failed. Uses the service role. Idempotent.
 */
export async function ensureProfileForAuthUser(user: User): Promise<ProfileState | null> {
  const admin = createAdminSupabaseClient();
  const meta = user.user_metadata ?? {};
  const fullNameRaw = typeof meta.full_name === "string" ? meta.full_name.trim().slice(0, 120) : "";
  const fullName = fullNameRaw.length > 0 ? fullNameRaw : null;
  const primaryRole: PrimaryRole = meta.primary_role === "recruiter" ? "recruiter" : "individual";
  const privacyRaw =
    typeof meta.privacy_notice_version === "string" ? meta.privacy_notice_version.trim().slice(0, 32) : "";
  const privacyVersion = privacyRaw.length > 0 ? privacyRaw : null;

  const { error: insertError } = await admin.from("profiles").insert({
    id: user.id,
    full_name: fullName,
    primary_role: primaryRole,
  });

  // 23505 = unique_violation: another request already created the row.
  if (insertError && insertError.code !== "23505") {
    logFailure("profile_ensure_insert_failed", insertError);
    return null;
  }

  if (privacyVersion) {
    const { error: consentError } = await admin.from("consents").insert({
      user_id: user.id,
      purpose: "account",
      version: privacyVersion,
    });
    if (consentError && consentError.code !== "23505") {
      logFailure("profile_ensure_consent_failed", consentError);
    }
  }

  const { data, error } = await admin
    .from("profiles")
    .select("platform_role, primary_role, onboarded_at")
    .eq("id", user.id)
    .maybeSingle();

  if (error || !data) {
    logFailure("profile_ensure_read_failed", error);
    return null;
  }

  const row = data as AuthProfileRow;
  return {
    platformRole: row.platform_role,
    primaryRole: row.primary_role,
    onboarded: row.onboarded_at !== null,
  };
}

export type ProfileDetails = {
  fullName: string | null;
  headline: string | null;
  about: string | null;
  location: string | null;
  preferredLocations: string[];
  workPreferences: string[];
  careerGoals: string | null;
  githubUrl: string | null;
  portfolioUrl: string | null;
  photoPath: string | null;
};

export type EducationEntry = {
  id: string;
  institution: string;
  degree: string | null;
  fieldOfStudy: string | null;
  startDate: string;
  endDate: string | null;
  description: string | null;
};

export type WorkExperienceEntry = {
  id: string;
  company: string;
  jobTitle: string;
  location: string | null;
  startDate: string;
  endDate: string | null;
  isCurrent: boolean;
  description: string | null;
};

const PHOTO_URL_TTL_SECONDS = 300;

function logFailure(event: string, error: { code?: string; name?: string } | null) {
  console.error(event, { code: error?.code ?? "unknown" });
}

/** Empty text becomes null, so "not set" has one representation in the database. */
export function emptyToNull(value: string): string | null {
  return value.trim().length > 0 ? value.trim() : null;
}

export async function loadProfileDetails(supabase: UserSupabase, userId: string): Promise<ProfileDetails | null> {
  const { data, error } = await supabase
    .from("profiles")
    .select(
      "full_name, headline, about, location, preferred_locations, work_preferences, career_goals, github_url, portfolio_url, photo_path",
    )
    .eq("id", userId)
    .maybeSingle();

  if (error) {
    logFailure("profile_details_read_failed", error);
    throw new Error("Could not load your profile.");
  }
  if (!data) return null;

  return {
    fullName: data.full_name,
    headline: data.headline,
    about: data.about,
    location: data.location,
    preferredLocations: data.preferred_locations ?? [],
    workPreferences: data.work_preferences ?? [],
    careerGoals: data.career_goals,
    githubUrl: data.github_url,
    portfolioUrl: data.portfolio_url,
    photoPath: data.photo_path,
  };
}

export async function loadEducations(supabase: UserSupabase, userId: string): Promise<EducationEntry[]> {
  const { data, error } = await supabase
    .from("educations")
    .select("id, institution, degree, field_of_study, start_date, end_date, description")
    .eq("user_id", userId)
    .order("start_date", { ascending: false });

  if (error) {
    logFailure("education_read_failed", error);
    throw new Error("Could not load your education.");
  }

  return (data ?? []).map((row) => ({
    id: row.id,
    institution: row.institution,
    degree: row.degree,
    fieldOfStudy: row.field_of_study,
    startDate: row.start_date,
    endDate: row.end_date,
    description: row.description,
  }));
}

export async function loadWorkExperiences(supabase: UserSupabase, userId: string): Promise<WorkExperienceEntry[]> {
  const { data, error } = await supabase
    .from("work_experiences")
    .select("id, company, job_title, location, start_date, end_date, is_current, description")
    .eq("user_id", userId)
    .order("start_date", { ascending: false });

  if (error) {
    logFailure("work_experience_read_failed", error);
    throw new Error("Could not load your work experience.");
  }

  return (data ?? []).map((row) => ({
    id: row.id,
    company: row.company,
    jobTitle: row.job_title,
    location: row.location,
    startDate: row.start_date,
    endDate: row.end_date,
    isCurrent: row.is_current,
    description: row.description,
  }));
}

export type ProfileDetailsValues = {
  headline: string;
  about: string;
  location: string;
  preferredLocations: string[];
  workPreferences: string[];
  careerGoals: string;
  githubUrl: string;
  portfolioUrl: string;
};

/** Returns true only when exactly one row was updated. RLS blocks other users' rows silently. */
export async function saveProfileDetails(
  supabase: UserSupabase,
  userId: string,
  values: ProfileDetailsValues,
): Promise<boolean> {
  const { data, error } = await supabase
    .from("profiles")
    .update({
      headline: emptyToNull(values.headline),
      about: emptyToNull(values.about),
      location: emptyToNull(values.location),
      preferred_locations: values.preferredLocations,
      work_preferences: values.workPreferences,
      career_goals: emptyToNull(values.careerGoals),
      github_url: emptyToNull(values.githubUrl),
      portfolio_url: emptyToNull(values.portfolioUrl),
    })
    .eq("id", userId)
    .select("id");

  if (error) logFailure("profile_details_update_failed", error);
  return !error && data !== null && data.length === 1;
}

export type EducationValues = {
  institution: string;
  degree: string;
  fieldOfStudy: string;
  startDate: string;
  endDate: string;
  description: string;
};

/** Inserts a new entry when no id is given, or updates an entry the user owns. Returns false if no row changed. */
export async function saveEducation(
  supabase: UserSupabase,
  userId: string,
  values: EducationValues,
  id?: string,
): Promise<boolean> {
  const row = {
    institution: values.institution.trim(),
    degree: emptyToNull(values.degree),
    field_of_study: emptyToNull(values.fieldOfStudy),
    start_date: values.startDate,
    end_date: emptyToNull(values.endDate),
    description: emptyToNull(values.description),
  };

  if (id) {
    const { data, error } = await supabase
      .from("educations")
      .update(row)
      .eq("id", id)
      .eq("user_id", userId)
      .select("id");
    if (error) logFailure("education_update_failed", error);
    return !error && data !== null && data.length === 1;
  }

  const { data, error } = await supabase
    .from("educations")
    .insert({ ...row, user_id: userId })
    .select("id");
  if (error) logFailure("education_insert_failed", error);
  return !error && data !== null && data.length === 1;
}

export type WorkExperienceValues = {
  company: string;
  jobTitle: string;
  location: string;
  startDate: string;
  endDate: string;
  isCurrent: boolean;
  description: string;
};

export async function saveWorkExperience(
  supabase: UserSupabase,
  userId: string,
  values: WorkExperienceValues,
  id?: string,
): Promise<boolean> {
  const row = {
    company: values.company.trim(),
    job_title: values.jobTitle.trim(),
    location: emptyToNull(values.location),
    start_date: values.startDate,
    end_date: values.isCurrent ? null : emptyToNull(values.endDate),
    is_current: values.isCurrent,
    description: emptyToNull(values.description),
  };

  if (id) {
    const { data, error } = await supabase
      .from("work_experiences")
      .update(row)
      .eq("id", id)
      .eq("user_id", userId)
      .select("id");
    if (error) logFailure("work_experience_update_failed", error);
    return !error && data !== null && data.length === 1;
  }

  const { data, error } = await supabase
    .from("work_experiences")
    .insert({ ...row, user_id: userId })
    .select("id");
  if (error) logFailure("work_experience_insert_failed", error);
  return !error && data !== null && data.length === 1;
}

export async function deleteEntry(
  supabase: UserSupabase,
  table: "educations" | "work_experiences",
  userId: string,
  id: string,
): Promise<boolean> {
  const { data, error } = await supabase.from(table).delete().eq("id", id).eq("user_id", userId).select("id");
  if (error) logFailure(`${table}_delete_failed`, error);
  return !error && data !== null && data.length === 1;
}

/** Sets or clears the photo path. Returns false if the profile row was not updated. */
export async function setPhotoPath(supabase: UserSupabase, userId: string, path: string | null): Promise<boolean> {
  const { data, error } = await supabase.from("profiles").update({ photo_path: path }).eq("id", userId).select("id");
  if (error) logFailure("profile_photo_update_failed", error);
  return !error && data !== null && data.length === 1;
}

/** Short-lived link for the owner's own photo. Storage RLS limits this to the owner's folder. */
export async function createPhotoUrl(supabase: UserSupabase, path: string): Promise<string | null> {
  const { data, error } = await supabase.storage
    .from("profile-photos")
    .createSignedUrl(path, PHOTO_URL_TTL_SECONDS);
  if (error) {
    logFailure("photo_signed_url_failed", error);
    return null;
  }
  return data.signedUrl;
}

export async function uploadPhoto(
  supabase: UserSupabase,
  path: string,
  bytes: Uint8Array,
  contentType: string,
): Promise<boolean> {
  const { error } = await supabase.storage
    .from("profile-photos")
    .upload(path, new Blob([Uint8Array.from(bytes)], { type: contentType }), { contentType, upsert: false });
  if (error) logFailure("photo_upload_failed", error);
  return !error;
}

/** Best-effort removal. A failure is logged and does not undo a profile change. */
export async function removePhoto(supabase: UserSupabase, path: string): Promise<void> {
  const { error } = await supabase.storage.from("profile-photos").remove([path]);
  if (error) logFailure("photo_remove_failed", error);
}
