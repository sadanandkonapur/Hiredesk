import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

type SettingsError = {
  code?: string;
  message?: string;
  details?: string | null;
};

/**
 * Saves columns on the signed-in user's profile_settings row.
 *
 * Upsert is avoided because PostgREST's ON CONFLICT DO UPDATE writes user_id,
 * and authenticated users are not granted UPDATE on profile_settings.user_id.
 * Existing rows are updated without user_id. Missing rows are inserted.
 */
export async function writeOwnProfileSettings(
  supabase: SupabaseClient,
  userId: string,
  input: object,
): Promise<{ error: SettingsError | null }> {
  const { data: existing, error: readError } = await supabase
    .from("profile_settings")
    .select("user_id")
    .eq("user_id", userId)
    .maybeSingle();

  if (readError) return { error: readError };

  if (existing) {
    return updateExisting(supabase, userId, input);
  }

  const { error: insertError } = await supabase
    .from("profile_settings")
    .insert({ ...input, user_id: userId });

  if (!insertError) return { error: null };

  if (insertError.code === "23505" && isUserIdConflict(insertError)) {
    return updateExisting(supabase, userId, input);
  }

  return { error: insertError };
}

async function updateExisting(
  supabase: SupabaseClient,
  userId: string,
  input: object,
): Promise<{ error: SettingsError | null }> {
  const { data, error } = await supabase
    .from("profile_settings")
    .update(input)
    .eq("user_id", userId)
    .select("user_id");

  if (error) return { error };
  if (!data || data.length === 0) {
    return { error: { code: "no_rows_updated", message: "No profile settings row was updated." } };
  }
  return { error: null };
}

function isUserIdConflict(error: SettingsError): boolean {
  const text = `${error.message ?? ""} ${error.details ?? ""}`;
  return text.includes("profile_settings_pkey") || text.includes("(user_id)");
}

export function isDuplicateHandle(error: SettingsError): boolean {
  if (error.code !== "23505") return false;
  const text = `${error.message ?? ""} ${error.details ?? ""}`;
  return text.includes("handle") || !isUserIdConflict(error);
}
