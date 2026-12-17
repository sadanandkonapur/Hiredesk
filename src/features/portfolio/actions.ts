"use server";

import { revalidatePath } from "next/cache";
import type { z } from "zod";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { portfolioSettingsSchema } from "@/lib/validations/portfolio";
import { recordAuditEvent } from "@/services/audit";
import { savePortfolioSettings } from "@/services/portfolio";

export type PortfolioActionResult =
  | { status: "ok"; message: string }
  | { status: "error"; message: string; fieldErrors?: Record<string, string> };

const LOG_IN = "Log in to continue.";
const GENERIC_ERROR = "Something went wrong. Try again.";

function fieldErrorsFrom(error: z.ZodError): Record<string, string> {
  const fieldErrors: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    if (!fieldErrors[key]) fieldErrors[key] = issue.message;
  }
  return fieldErrors;
}

export async function savePortfolioSettingsAction(raw: unknown): Promise<PortfolioActionResult> {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { status: "error", message: LOG_IN };

  const parsed = portfolioSettingsSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      status: "error",
      message: "Check the highlighted fields.",
      fieldErrors: fieldErrorsFrom(parsed.error),
    };
  }

  const outcome = await savePortfolioSettings(supabase, user.id, {
    handle: parsed.data.handle || null,
    public_profile: parsed.data.publicProfile,
    show_about: parsed.data.showAbout,
    show_skills: parsed.data.showSkills,
    show_projects: parsed.data.showProjects,
    show_evidence: parsed.data.showEvidence,
  });

  if (!outcome.ok) {
    if (outcome.kind === "duplicate") {
      return {
        status: "error",
        message: "That handle is already taken.",
        fieldErrors: { handle: "Choose a different handle." },
      };
    }
    return { status: "error", message: GENERIC_ERROR };
  }

  await recordAuditEvent({
    actorId: user.id,
    action: "portfolio.settings_updated",
    entityType: "profile_settings",
    entityId: user.id,
    metadata: {
      public_profile: parsed.data.publicProfile,
      has_handle: Boolean(parsed.data.handle),
    },
  });

  revalidatePath("/portfolio");
  if (parsed.data.handle) {
    revalidatePath(`/p/${parsed.data.handle}`);
  }
  return { status: "ok", message: "Portfolio settings saved." };
}
