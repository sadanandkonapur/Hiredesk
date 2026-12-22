import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { LatexKind } from "@/lib/latex/document";

function logFailure(event: string, error: { code?: string } | null) {
  console.error(JSON.stringify({ event, code: error?.code ?? "unknown" }));
}

export async function loadLatexDocument(
  supabase: SupabaseClient,
  userId: string,
  kind: LatexKind,
): Promise<{ ok: true; source: string | null } | { ok: false }> {
  const { data, error } = await supabase
    .from("latex_documents")
    .select("source")
    .eq("user_id", userId)
    .eq("kind", kind)
    .maybeSingle();
  if (error) {
    logFailure("latex.load_failed", error);
    return { ok: false };
  }
  return { ok: true, source: (data?.source as string | undefined) ?? null };
}

export async function saveLatexDocument(
  supabase: SupabaseClient,
  userId: string,
  kind: LatexKind,
  source: string,
): Promise<"saved" | "missing_table" | "error"> {
  const { data: existing, error: readError } = await supabase
    .from("latex_documents")
    .select("kind")
    .eq("user_id", userId)
    .eq("kind", kind)
    .maybeSingle();
  if (readError) {
    logFailure("latex.read_before_save_failed", readError);
    return readError.code === "PGRST205" ? "missing_table" : "error";
  }

  if (existing) {
    const { data, error } = await supabase
      .from("latex_documents")
      .update({ source })
      .eq("user_id", userId)
      .eq("kind", kind)
      .select("kind");
    if (error || !data || data.length === 0) {
      logFailure("latex.update_failed", error);
      return "error";
    }
    return "saved";
  }

  const { error } = await supabase.from("latex_documents").insert({
    user_id: userId,
    kind,
    source,
  });
  if (error?.code === "23505") {
    const { data, error: updateError } = await supabase
      .from("latex_documents")
      .update({ source })
      .eq("user_id", userId)
      .eq("kind", kind)
      .select("kind");
    if (updateError || !data || data.length === 0) {
      logFailure("latex.update_failed", updateError);
      return "error";
    }
    return "saved";
  }
  if (error) {
    logFailure("latex.insert_failed", error);
    return error.code === "PGRST205" ? "missing_table" : "error";
  }
  return "saved";
}
