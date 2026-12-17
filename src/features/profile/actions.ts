"use server";

import type { z } from "zod";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { detectPhotoType, photoExtension } from "@/lib/profile/photo";
import {
  educationSchema,
  entryIdSchema,
  PHOTO_MAX_BYTES,
  parsePreferredLocations,
  profileDetailsSchema,
  workExperienceSchema,
} from "@/lib/validations/profile";
import { recordAuditEvent } from "@/services/audit";
import {
  deleteEntry,
  loadProfileDetails,
  removePhoto,
  saveEducation,
  saveProfileDetails,
  saveWorkExperience,
  setPhotoPath,
  uploadPhoto,
} from "@/services/profile";

/**
 * Server Actions for the individual profile. Each action:
 * 1. checks the session with getUser(), never trusting input for identity,
 * 2. parses its input with the shared Zod schema (client input is untrusted),
 * 3. runs as the signed-in user, so RLS applies to every write,
 * 4. records an audit event with codes and ids only, never field values,
 * 5. returns a message the form can show. Errors are logged by code only.
 */

export type ProfileActionResult =
  | { status: "ok"; message: string }
  | { status: "error"; message: string; fieldErrors?: Record<string, string> };

const GENERIC_ERROR = "Something went wrong. Try again.";
const NOT_FOUND = "This entry could not be found. It may have been deleted.";
const LOG_IN = "Log in to continue.";

function fieldErrorsFrom(error: z.ZodError): Record<string, string> {
  const fieldErrors: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    if (!fieldErrors[key]) fieldErrors[key] = issue.message;
  }
  return fieldErrors;
}

function invalidInput(error: z.ZodError): ProfileActionResult {
  return { status: "error", message: "Check the highlighted fields.", fieldErrors: fieldErrorsFrom(error) };
}

async function currentUser() {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  return { supabase, userId: user.id };
}

/** Photo paths always start with the owner's id. Anything else is refused before a storage call. */
function isOwnedPhotoPath(path: string, userId: string): boolean {
  return path.startsWith(`${userId}/`) && !path.includes("..") && path.length <= 300;
}

export async function saveProfileDetailsAction(input: unknown): Promise<ProfileActionResult> {
  const parsed = profileDetailsSchema.safeParse(input);
  if (!parsed.success) return invalidInput(parsed.error);

  try {
    const session = await currentUser();
    if (!session) return { status: "error", message: LOG_IN };

    const { preferredLocations, ...rest } = parsed.data;
    const locations = parsePreferredLocations(preferredLocations);
    if (!locations.ok) return { status: "error", message: "Check the highlighted fields.", fieldErrors: { preferredLocations: locations.message } };

    const saved = await saveProfileDetails(session.supabase, session.userId, {
      ...rest,
      preferredLocations: locations.value,
    });
    if (!saved) return { status: "error", message: "We could not save your profile. Try again." };

    await recordAuditEvent({
      actorId: session.userId,
      action: "profile.details_updated",
      entityType: "profile",
      entityId: session.userId,
      metadata: { section: "details" },
    });
    return { status: "ok", message: "Your profile is saved." };
  } catch (error) {
    console.error("profile_details_save_unavailable", { code: error instanceof Error ? error.name : "unknown" });
    return { status: "error", message: GENERIC_ERROR };
  }
}

export async function saveEducationAction(input: unknown): Promise<ProfileActionResult> {
  const parsed = educationSchema.safeParse(input);
  if (!parsed.success) return invalidInput(parsed.error);

  const { id, ...values } = parsed.data;
  if (id !== undefined && id !== "" && !entryIdSchema.safeParse({ id }).success) {
    return { status: "error", message: NOT_FOUND };
  }

  try {
    const session = await currentUser();
    if (!session) return { status: "error", message: LOG_IN };

    const entryId = id || undefined;
    const saved = await saveEducation(session.supabase, session.userId, values, entryId);
    if (!saved) return { status: "error", message: entryId ? NOT_FOUND : GENERIC_ERROR };

    await recordAuditEvent({
      actorId: session.userId,
      action: "education.saved",
      entityType: "education",
      metadata: { operation: entryId ? "updated" : "created" },
    });
    return { status: "ok", message: "Education saved." };
  } catch (error) {
    console.error("education_save_unavailable", { code: error instanceof Error ? error.name : "unknown" });
    return { status: "error", message: GENERIC_ERROR };
  }
}

export async function deleteEducationAction(input: unknown): Promise<ProfileActionResult> {
  const parsed = entryIdSchema.safeParse(input);
  if (!parsed.success) return { status: "error", message: NOT_FOUND };

  try {
    const session = await currentUser();
    if (!session) return { status: "error", message: LOG_IN };

    const deleted = await deleteEntry(session.supabase, "educations", session.userId, parsed.data.id);
    if (!deleted) return { status: "error", message: NOT_FOUND };

    await recordAuditEvent({
      actorId: session.userId,
      action: "education.deleted",
      entityType: "education",
    });
    return { status: "ok", message: "Education entry deleted." };
  } catch (error) {
    console.error("education_delete_unavailable", { code: error instanceof Error ? error.name : "unknown" });
    return { status: "error", message: GENERIC_ERROR };
  }
}

export async function saveWorkExperienceAction(input: unknown): Promise<ProfileActionResult> {
  const parsed = workExperienceSchema.safeParse(input);
  if (!parsed.success) return invalidInput(parsed.error);

  const { id, ...values } = parsed.data;
  if (id !== undefined && id !== "" && !entryIdSchema.safeParse({ id }).success) {
    return { status: "error", message: NOT_FOUND };
  }

  try {
    const session = await currentUser();
    if (!session) return { status: "error", message: LOG_IN };

    const entryId = id || undefined;
    const saved = await saveWorkExperience(session.supabase, session.userId, values, entryId);
    if (!saved) return { status: "error", message: entryId ? NOT_FOUND : GENERIC_ERROR };

    await recordAuditEvent({
      actorId: session.userId,
      action: "work_experience.saved",
      entityType: "work_experience",
      metadata: { operation: entryId ? "updated" : "created" },
    });
    return { status: "ok", message: "Work experience saved." };
  } catch (error) {
    console.error("work_experience_save_unavailable", { code: error instanceof Error ? error.name : "unknown" });
    return { status: "error", message: GENERIC_ERROR };
  }
}

export async function deleteWorkExperienceAction(input: unknown): Promise<ProfileActionResult> {
  const parsed = entryIdSchema.safeParse(input);
  if (!parsed.success) return { status: "error", message: NOT_FOUND };

  try {
    const session = await currentUser();
    if (!session) return { status: "error", message: LOG_IN };

    const deleted = await deleteEntry(session.supabase, "work_experiences", session.userId, parsed.data.id);
    if (!deleted) return { status: "error", message: NOT_FOUND };

    await recordAuditEvent({
      actorId: session.userId,
      action: "work_experience.deleted",
      entityType: "work_experience",
    });
    return { status: "ok", message: "Work experience entry deleted." };
  } catch (error) {
    console.error("work_experience_delete_unavailable", { code: error instanceof Error ? error.name : "unknown" });
    return { status: "error", message: GENERIC_ERROR };
  }
}

/**
 * Uploads a profile photo. The type is decided from the file's first bytes, not from the
 * browser's claimed type or the file name. Storage also enforces the bucket's size and MIME limits.
 */
export async function uploadProfilePhotoAction(formData: FormData): Promise<ProfileActionResult> {
  const file = formData.get("photo");
  if (!(file instanceof File) || file.size === 0) {
    return { status: "error", message: "Choose an image to upload.", fieldErrors: { photo: "Choose an image to upload." } };
  }
  if (file.size > PHOTO_MAX_BYTES) {
    const message = "Photo must be 2 MB or smaller.";
    return { status: "error", message, fieldErrors: { photo: message } };
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  const type = detectPhotoType(bytes);
  if (!type) {
    const message = "Upload a JPEG, PNG or WebP image.";
    return { status: "error", message, fieldErrors: { photo: message } };
  }

  try {
    const session = await currentUser();
    if (!session) return { status: "error", message: LOG_IN };

    const previous = (await loadProfileDetails(session.supabase, session.userId))?.photoPath ?? null;
    const path = `${session.userId}/${crypto.randomUUID()}.${photoExtension(type)}`;

    const uploaded = await uploadPhoto(session.supabase, path, bytes, type);
    if (!uploaded) return { status: "error", message: "We could not upload your photo. Try again." };

    const saved = await setPhotoPath(session.supabase, session.userId, path);
    if (!saved) {
      await removePhoto(session.supabase, path);
      return { status: "error", message: "We could not save your photo. Try again." };
    }

    if (previous && previous !== path && isOwnedPhotoPath(previous, session.userId)) {
      await removePhoto(session.supabase, previous);
    }

    await recordAuditEvent({
      actorId: session.userId,
      action: "profile.photo_updated",
      entityType: "profile",
      entityId: session.userId,
    });
    return { status: "ok", message: "Your photo is updated." };
  } catch (error) {
    console.error("photo_upload_unavailable", { code: error instanceof Error ? error.name : "unknown" });
    return { status: "error", message: GENERIC_ERROR };
  }
}

export async function removeProfilePhotoAction(): Promise<ProfileActionResult> {
  try {
    const session = await currentUser();
    if (!session) return { status: "error", message: LOG_IN };

    const current = (await loadProfileDetails(session.supabase, session.userId))?.photoPath ?? null;
    if (!current) return { status: "ok", message: "There is no photo to remove." };

    const cleared = await setPhotoPath(session.supabase, session.userId, null);
    if (!cleared) return { status: "error", message: "We could not remove your photo. Try again." };

    if (isOwnedPhotoPath(current, session.userId)) {
      await removePhoto(session.supabase, current);
    }

    await recordAuditEvent({
      actorId: session.userId,
      action: "profile.photo_removed",
      entityType: "profile",
      entityId: session.userId,
    });
    return { status: "ok", message: "Your photo is removed." };
  } catch (error) {
    console.error("photo_remove_unavailable", { code: error instanceof Error ? error.name : "unknown" });
    return { status: "error", message: GENERIC_ERROR };
  }
}
