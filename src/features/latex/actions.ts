"use server";

import { createServerSupabaseClient } from "@/lib/supabase/server";
import { latexDocumentSchema } from "@/lib/validations/latex";
import { recordAuditEvent } from "@/services/audit";
import { saveLatexDocument } from "@/services/latex-documents";

export async function saveLatexDocumentAction(
  raw: unknown,
): Promise<{ status: "ok" | "error" | "browser_only"; message: string }> {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { status: "error", message: "Log in to continue." };

  const parsed = latexDocumentSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      status: "error",
      message: parsed.error.issues[0]?.message ?? "Check the LaTeX code.",
    };
  }

  const saved = await saveLatexDocument(
    supabase,
    user.id,
    parsed.data.kind,
    parsed.data.source,
  );
  if (saved === "missing_table") {
    return {
      status: "browser_only",
      message: "LaTeX code saved in this browser.",
    };
  }
  if (saved !== "saved") {
    return { status: "error", message: "Your LaTeX code could not be saved. Try again." };
  }

  await recordAuditEvent({
    actorId: user.id,
    action: "latex.saved",
    entityType: "latex_documents",
    entityId: user.id,
    metadata: { kind: parsed.data.kind, characters: parsed.data.source.length },
  });

  return {
    status: "ok",
    message:
      parsed.data.kind === "resume"
        ? "LaTeX resume saved."
        : "LaTeX portfolio saved.",
  };
}
