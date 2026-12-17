"use server";

import { createHash, randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import {
  detectResumeType,
  RESUME_MAX_BYTES,
  resumeExtension,
  sanitizeFilename,
} from "@/lib/resumes/file";
import { entryIdSchema } from "@/lib/validations/profile";
import { recordAuditEvent } from "@/services/audit";
import {
  createResumeDownloadUrl,
  deleteResumeRow,
  insertResumeRow,
  loadResumeById,
  loadResumes,
  removeResumeFile,
  replaceResumeRow,
  setPrimaryResume,
  uploadResumeFile,
} from "@/services/resumes";

export type ResumeActionResult =
  | { status: "ok"; message: string }
  | { status: "error"; message: string };

export type ResumeDownloadResult =
  | { status: "ok"; url: string }
  | { status: "error"; message: string };

const LOG_IN = "Log in to continue.";
const GENERIC_ERROR = "Something went wrong. Try again.";
const NOT_FOUND = "This resume could not be found. It may have been deleted.";

async function currentUser() {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return { supabase, user };
}

function isOwnedPath(userId: string, storagePath: string): boolean {
  return storagePath.startsWith(`${userId}/`);
}

async function readAndValidateResumeFile(formData: FormData) {
  const entry = formData.get("file");
  if (!(entry instanceof File) || entry.size === 0) {
    return { ok: false as const, message: "Choose a PDF or DOCX file to upload." };
  }
  if (entry.size > RESUME_MAX_BYTES) {
    return { ok: false as const, message: "File is too large. Maximum size is 5 MB." };
  }
  const bytes = new Uint8Array(await entry.arrayBuffer());
  if (bytes.byteLength === 0 || bytes.byteLength > RESUME_MAX_BYTES) {
    return { ok: false as const, message: "File is too large. Maximum size is 5 MB." };
  }
  const mimeType = detectResumeType(bytes);
  if (!mimeType) {
    return {
      ok: false as const,
      message: "Unsupported file format. Upload a valid PDF or DOCX resume.",
    };
  }
  const sha256 = createHash("sha256").update(bytes).digest("hex");
  const originalFilename = sanitizeFilename(entry.name || `resume.${resumeExtension(mimeType)}`);
  return {
    ok: true as const,
    bytes,
    mimeType,
    sha256,
    originalFilename,
    byteSize: bytes.byteLength,
  };
}

export async function uploadResumeAction(formData: FormData): Promise<ResumeActionResult> {
  const { supabase, user } = await currentUser();
  if (!user) return { status: "error", message: LOG_IN };

  const validated = await readAndValidateResumeFile(formData);
  if (!validated.ok) return { status: "error", message: validated.message };

  const existing = await loadResumes(supabase, user.id);
  const isFirst = existing !== null && existing.length === 0;
  const storagePath = `${user.id}/${randomUUID()}.${resumeExtension(validated.mimeType)}`;

  const uploaded = await uploadResumeFile(
    supabase,
    storagePath,
    validated.bytes,
    validated.mimeType,
  );
  if (!uploaded) return { status: "error", message: GENERIC_ERROR };

  const inserted = await insertResumeRow(supabase, user.id, {
    storage_path: storagePath,
    original_filename: validated.originalFilename,
    mime_type: validated.mimeType,
    byte_size: validated.byteSize,
    sha256: validated.sha256,
    is_primary: isFirst,
  });

  if (!inserted.ok) {
    await removeResumeFile(supabase, storagePath);
    return { status: "error", message: GENERIC_ERROR };
  }

  await recordAuditEvent({
    actorId: user.id,
    action: "resume.uploaded",
    entityType: "resume",
    entityId: inserted.data.id,
    metadata: { mime_type: validated.mimeType, byte_size: validated.byteSize, is_primary: isFirst },
  });
  revalidatePath("/resumes");
  return { status: "ok", message: "Resume uploaded." };
}

export async function replaceResumeAction(formData: FormData): Promise<ResumeActionResult> {
  const { supabase, user } = await currentUser();
  if (!user) return { status: "error", message: LOG_IN };

  const parsedId = entryIdSchema.safeParse({ id: formData.get("id") });
  if (!parsedId.success) return { status: "error", message: NOT_FOUND };

  const existing = await loadResumeById(supabase, user.id, parsedId.data.id);
  if (!existing) return { status: "error", message: NOT_FOUND };

  const validated = await readAndValidateResumeFile(formData);
  if (!validated.ok) return { status: "error", message: validated.message };

  const newPath = `${user.id}/${randomUUID()}.${resumeExtension(validated.mimeType)}`;
  const uploaded = await uploadResumeFile(supabase, newPath, validated.bytes, validated.mimeType);
  if (!uploaded) return { status: "error", message: GENERIC_ERROR };

  const updated = await replaceResumeRow(supabase, user.id, parsedId.data.id, {
    storage_path: newPath,
    original_filename: validated.originalFilename,
    mime_type: validated.mimeType,
    byte_size: validated.byteSize,
    sha256: validated.sha256,
  });

  if (!updated.ok) {
    await removeResumeFile(supabase, newPath);
    return { status: "error", message: updated.kind === "not_found" ? NOT_FOUND : GENERIC_ERROR };
  }

  if (isOwnedPath(user.id, existing.storage_path)) {
    await removeResumeFile(supabase, existing.storage_path);
  }

  await recordAuditEvent({
    actorId: user.id,
    action: "resume.replaced",
    entityType: "resume",
    entityId: parsedId.data.id,
    metadata: { mime_type: validated.mimeType, byte_size: validated.byteSize },
  });
  revalidatePath("/resumes");
  return { status: "ok", message: "Resume replaced." };
}

export async function setPrimaryResumeAction(rawId: unknown): Promise<ResumeActionResult> {
  const { supabase, user } = await currentUser();
  if (!user) return { status: "error", message: LOG_IN };

  const parsed = entryIdSchema.safeParse({ id: rawId });
  if (!parsed.success) return { status: "error", message: NOT_FOUND };

  const outcome = await setPrimaryResume(supabase, user.id, parsed.data.id);
  if (!outcome.ok) {
    return { status: "error", message: outcome.kind === "not_found" ? NOT_FOUND : GENERIC_ERROR };
  }

  await recordAuditEvent({
    actorId: user.id,
    action: "resume.primary_changed",
    entityType: "resume",
    entityId: parsed.data.id,
  });
  revalidatePath("/resumes");
  return { status: "ok", message: "Primary resume updated." };
}

export async function deleteResumeAction(rawId: unknown): Promise<ResumeActionResult> {
  const { supabase, user } = await currentUser();
  if (!user) return { status: "error", message: LOG_IN };

  const parsed = entryIdSchema.safeParse({ id: rawId });
  if (!parsed.success) return { status: "error", message: NOT_FOUND };

  const outcome = await deleteResumeRow(supabase, user.id, parsed.data.id);
  if (!outcome.ok) {
    return { status: "error", message: outcome.kind === "not_found" ? NOT_FOUND : GENERIC_ERROR };
  }

  if (isOwnedPath(user.id, outcome.data.storage_path)) {
    await removeResumeFile(supabase, outcome.data.storage_path);
  }

  await recordAuditEvent({
    actorId: user.id,
    action: "resume.deleted",
    entityType: "resume",
    entityId: parsed.data.id,
  });
  revalidatePath("/resumes");
  return { status: "ok", message: "Resume deleted." };
}

export async function getResumeDownloadUrlAction(rawId: unknown): Promise<ResumeDownloadResult> {
  const { supabase, user } = await currentUser();
  if (!user) return { status: "error", message: LOG_IN };

  const parsed = entryIdSchema.safeParse({ id: rawId });
  if (!parsed.success) return { status: "error", message: NOT_FOUND };

  const row = await loadResumeById(supabase, user.id, parsed.data.id);
  if (!row || !isOwnedPath(user.id, row.storage_path)) {
    return { status: "error", message: NOT_FOUND };
  }

  const url = await createResumeDownloadUrl(supabase, row.storage_path);
  if (!url) return { status: "error", message: GENERIC_ERROR };
  return { status: "ok", url };
}
