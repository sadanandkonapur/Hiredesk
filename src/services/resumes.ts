import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { ResumeMimeType } from "@/lib/resumes/file";

export const RESUMES_BUCKET = "resumes";
const SIGNED_URL_TTL_SECONDS = 120;

export interface ResumeRow {
  id: string;
  storage_path: string;
  original_filename: string;
  mime_type: ResumeMimeType;
  byte_size: number;
  sha256: string;
  is_primary: boolean;
  status: "stored";
  created_at: string;
}

export type ResumeServiceOutcome<T = void> =
  | { ok: true; data: T }
  | { ok: false; kind: "not_found" | "error" };

function logFailure(event: string, error: { code?: string; name?: string } | null) {
  console.error(JSON.stringify({ event, code: error?.code ?? error?.name ?? "unknown" }));
}

export async function loadResumes(
  supabase: SupabaseClient,
  userId: string,
): Promise<ResumeRow[] | null> {
  const { data, error } = await supabase
    .from("resumes")
    .select(
      "id, storage_path, original_filename, mime_type, byte_size, sha256, is_primary, status, created_at",
    )
    .eq("user_id", userId)
    .order("is_primary", { ascending: false })
    .order("created_at", { ascending: false });
  if (error) {
    logFailure("resumes.load_failed", error);
    return null;
  }
  return (data ?? []) as ResumeRow[];
}

export async function loadResumeById(
  supabase: SupabaseClient,
  userId: string,
  id: string,
): Promise<ResumeRow | null> {
  const { data, error } = await supabase
    .from("resumes")
    .select(
      "id, storage_path, original_filename, mime_type, byte_size, sha256, is_primary, status, created_at",
    )
    .eq("id", id)
    .eq("user_id", userId)
    .maybeSingle();
  if (error) {
    logFailure("resumes.load_one_failed", error);
    return null;
  }
  return (data as ResumeRow | null) ?? null;
}

export async function uploadResumeFile(
  supabase: SupabaseClient,
  storagePath: string,
  bytes: Uint8Array,
  contentType: ResumeMimeType,
): Promise<boolean> {
  const { error } = await supabase.storage
    .from(RESUMES_BUCKET)
    .upload(storagePath, new Blob([Uint8Array.from(bytes)], { type: contentType }), {
      contentType,
      upsert: false,
    });
  if (error) {
    logFailure("resumes.storage_upload_failed", error);
    return false;
  }
  return true;
}

export async function removeResumeFile(
  supabase: SupabaseClient,
  storagePath: string,
): Promise<void> {
  const { error } = await supabase.storage.from(RESUMES_BUCKET).remove([storagePath]);
  if (error) {
    logFailure("resumes.storage_remove_failed", error);
  }
}

export async function createResumeDownloadUrl(
  supabase: SupabaseClient,
  storagePath: string,
): Promise<string | null> {
  const { data, error } = await supabase.storage
    .from(RESUMES_BUCKET)
    .createSignedUrl(storagePath, SIGNED_URL_TTL_SECONDS);
  if (error || !data?.signedUrl) {
    logFailure("resumes.signed_url_failed", error);
    return null;
  }
  return data.signedUrl;
}

export async function insertResumeRow(
  supabase: SupabaseClient,
  userId: string,
  row: {
    storage_path: string;
    original_filename: string;
    mime_type: ResumeMimeType;
    byte_size: number;
    sha256: string;
    is_primary: boolean;
  },
): Promise<ResumeServiceOutcome<{ id: string }>> {
  const { data, error } = await supabase
    .from("resumes")
    .insert({ user_id: userId, ...row, status: "stored" })
    .select("id")
    .single();
  if (error) {
    logFailure("resumes.insert_failed", error);
    return { ok: false, kind: "error" };
  }
  return { ok: true, data: { id: data.id } };
}

export async function replaceResumeRow(
  supabase: SupabaseClient,
  userId: string,
  id: string,
  row: {
    storage_path: string;
    original_filename: string;
    mime_type: ResumeMimeType;
    byte_size: number;
    sha256: string;
  },
): Promise<ResumeServiceOutcome<{ id: string }>> {
  const { data, error } = await supabase
    .from("resumes")
    .update(row)
    .eq("id", id)
    .eq("user_id", userId)
    .select("id");
  if (error) {
    logFailure("resumes.replace_failed", error);
    return { ok: false, kind: "error" };
  }
  const updated = data?.[0];
  if (!updated) return { ok: false, kind: "not_found" };
  return { ok: true, data: { id: updated.id } };
}

export async function setPrimaryResume(
  supabase: SupabaseClient,
  userId: string,
  id: string,
): Promise<ResumeServiceOutcome> {
  const { error: clearError } = await supabase
    .from("resumes")
    .update({ is_primary: false })
    .eq("user_id", userId)
    .eq("is_primary", true);
  if (clearError) {
    logFailure("resumes.clear_primary_failed", clearError);
    return { ok: false, kind: "error" };
  }

  const { data, error } = await supabase
    .from("resumes")
    .update({ is_primary: true })
    .eq("id", id)
    .eq("user_id", userId)
    .select("id");
  if (error) {
    logFailure("resumes.set_primary_failed", error);
    return { ok: false, kind: "error" };
  }
  if (!data || data.length === 0) return { ok: false, kind: "not_found" };
  return { ok: true, data: undefined };
}

export async function deleteResumeRow(
  supabase: SupabaseClient,
  userId: string,
  id: string,
): Promise<ResumeServiceOutcome<{ storage_path: string }>> {
  const { data, error } = await supabase
    .from("resumes")
    .delete()
    .eq("id", id)
    .eq("user_id", userId)
    .select("storage_path");
  if (error) {
    logFailure("resumes.delete_failed", error);
    return { ok: false, kind: "error" };
  }
  const deleted = data?.[0];
  if (!deleted) return { ok: false, kind: "not_found" };
  return { ok: true, data: { storage_path: deleted.storage_path } };
}
