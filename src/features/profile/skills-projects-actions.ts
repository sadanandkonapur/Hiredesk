"use server";

import { revalidatePath } from "next/cache";
import type { z } from "zod";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { entryIdSchema } from "@/lib/validations/profile";
import {
  addCatalogSkillSchema,
  addCustomSkillSchema,
  parseTechnologies,
  projectSchema,
  softSkillSchema,
  updateSkillProficiencySchema,
} from "@/lib/validations/skills-projects";
import { recordAuditEvent } from "@/services/audit";
import {
  addCatalogSkill,
  addCustomSkill,
  addSoftSkill,
  deleteCandidateSkill,
  deleteProject,
  deleteSoftSkill,
  saveProject,
  updateCandidateSkillProficiency,
} from "@/services/skills-projects";
import type { ProfileActionResult } from "./actions";

const GENERIC_ERROR = "Something went wrong. Try again.";
const NOT_FOUND = "This entry could not be found. It may have been deleted.";
const LOG_IN = "Log in to continue.";

function fieldErrorsFrom(error: z.ZodError): Record<string, string> {
  const fieldErrors: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.length > 0 ? issue.path.join(".") : "form";
    if (!fieldErrors[key]) fieldErrors[key] = issue.message;
  }
  return fieldErrors;
}

function invalidInput(error: z.ZodError): ProfileActionResult {
  return {
    status: "error",
    message: "Check the highlighted fields.",
    fieldErrors: fieldErrorsFrom(error),
  };
}

async function currentUser() {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return { supabase, user };
}

export async function addCatalogSkillAction(raw: unknown): Promise<ProfileActionResult> {
  const { supabase, user } = await currentUser();
  if (!user) return { status: "error", message: LOG_IN };

  const parsed = addCatalogSkillSchema.safeParse(raw);
  if (!parsed.success) return invalidInput(parsed.error);

  const outcome = await addCatalogSkill(supabase, user.id, {
    skillId: parsed.data.skillId,
    proficiency: parsed.data.proficiency || null,
  });
  if (!outcome.ok) {
    if (outcome.kind === "duplicate") {
      return { status: "error", message: "That skill is already on your profile." };
    }
    return { status: "error", message: GENERIC_ERROR };
  }

  await recordAuditEvent({
    actorId: user.id,
    action: "candidate_skill.added",
    entityType: "candidate_skill",
    entityId: outcome.data.id,
    metadata: { kind: "catalog" },
  });
  revalidatePath("/skills");
  return { status: "ok", message: "Skill added." };
}

export async function addCustomSkillAction(raw: unknown): Promise<ProfileActionResult> {
  const { supabase, user } = await currentUser();
  if (!user) return { status: "error", message: LOG_IN };

  const parsed = addCustomSkillSchema.safeParse(raw);
  if (!parsed.success) return invalidInput(parsed.error);

  const outcome = await addCustomSkill(supabase, user.id, {
    customName: parsed.data.customName,
    proficiency: parsed.data.proficiency || null,
  });
  if (!outcome.ok) {
    if (outcome.kind === "duplicate") {
      return { status: "error", message: "You already added that custom skill." };
    }
    return { status: "error", message: GENERIC_ERROR };
  }

  await recordAuditEvent({
    actorId: user.id,
    action: "candidate_skill.added",
    entityType: "candidate_skill",
    entityId: outcome.data.id,
    metadata: { kind: "custom", needs_normalization: true },
  });
  revalidatePath("/skills");
  return { status: "ok", message: "Custom skill added as self-reported." };
}

export async function updateSkillProficiencyAction(raw: unknown): Promise<ProfileActionResult> {
  const { supabase, user } = await currentUser();
  if (!user) return { status: "error", message: LOG_IN };

  const parsed = updateSkillProficiencySchema.safeParse(raw);
  if (!parsed.success) return invalidInput(parsed.error);

  const outcome = await updateCandidateSkillProficiency(
    supabase,
    user.id,
    parsed.data.id,
    parsed.data.proficiency || null,
  );
  if (!outcome.ok) {
    return { status: "error", message: outcome.kind === "not_found" ? NOT_FOUND : GENERIC_ERROR };
  }

  await recordAuditEvent({
    actorId: user.id,
    action: "candidate_skill.updated",
    entityType: "candidate_skill",
    entityId: parsed.data.id,
  });
  revalidatePath("/skills");
  return { status: "ok", message: "Proficiency updated." };
}

export async function deleteCandidateSkillAction(rawId: unknown): Promise<ProfileActionResult> {
  const { supabase, user } = await currentUser();
  if (!user) return { status: "error", message: LOG_IN };

  const parsed = entryIdSchema.safeParse({ id: rawId });
  if (!parsed.success) return { status: "error", message: NOT_FOUND };

  const outcome = await deleteCandidateSkill(supabase, user.id, parsed.data.id);
  if (!outcome.ok) {
    return { status: "error", message: outcome.kind === "not_found" ? NOT_FOUND : GENERIC_ERROR };
  }

  await recordAuditEvent({
    actorId: user.id,
    action: "candidate_skill.deleted",
    entityType: "candidate_skill",
    entityId: parsed.data.id,
  });
  revalidatePath("/skills");
  return { status: "ok", message: "Skill removed." };
}

export async function addSoftSkillAction(raw: unknown): Promise<ProfileActionResult> {
  const { supabase, user } = await currentUser();
  if (!user) return { status: "error", message: LOG_IN };

  const parsed = softSkillSchema.safeParse(raw);
  if (!parsed.success) return invalidInput(parsed.error);

  const outcome = await addSoftSkill(supabase, user.id, parsed.data.name);
  if (!outcome.ok) {
    if (outcome.kind === "duplicate") {
      return { status: "error", message: "That soft skill is already listed." };
    }
    return { status: "error", message: GENERIC_ERROR };
  }

  await recordAuditEvent({
    actorId: user.id,
    action: "soft_skill.added",
    entityType: "soft_skill",
    entityId: outcome.data.id,
  });
  revalidatePath("/skills");
  return { status: "ok", message: "Soft skill added." };
}

export async function deleteSoftSkillAction(rawId: unknown): Promise<ProfileActionResult> {
  const { supabase, user } = await currentUser();
  if (!user) return { status: "error", message: LOG_IN };

  const parsed = entryIdSchema.safeParse({ id: rawId });
  if (!parsed.success) return { status: "error", message: NOT_FOUND };

  const outcome = await deleteSoftSkill(supabase, user.id, parsed.data.id);
  if (!outcome.ok) {
    return { status: "error", message: outcome.kind === "not_found" ? NOT_FOUND : GENERIC_ERROR };
  }

  await recordAuditEvent({
    actorId: user.id,
    action: "soft_skill.deleted",
    entityType: "soft_skill",
    entityId: parsed.data.id,
  });
  revalidatePath("/skills");
  return { status: "ok", message: "Soft skill removed." };
}

export async function saveProjectAction(raw: unknown): Promise<ProfileActionResult> {
  const { supabase, user } = await currentUser();
  if (!user) return { status: "error", message: LOG_IN };

  const parsed = projectSchema.safeParse(raw);
  if (!parsed.success) return invalidInput(parsed.error);

  const outcome = await saveProject(supabase, user.id, {
    id: parsed.data.id || undefined,
    title: parsed.data.title,
    description: parsed.data.description || null,
    role: parsed.data.role || null,
    start_date: parsed.data.startDate || null,
    end_date: parsed.data.endDate || null,
    technologies: parseTechnologies(parsed.data.technologiesText),
    links: parsed.data.links,
    visibility: parsed.data.visibility,
  });
  if (!outcome.ok) {
    return { status: "error", message: outcome.kind === "not_found" ? NOT_FOUND : GENERIC_ERROR };
  }

  await recordAuditEvent({
    actorId: user.id,
    action: "project.saved",
    entityType: "project",
    entityId: outcome.data.id,
    metadata: { visibility: parsed.data.visibility },
  });
  revalidatePath("/skills");
  return { status: "ok", message: parsed.data.id ? "Project updated." : "Project added." };
}

export async function deleteProjectAction(rawId: unknown): Promise<ProfileActionResult> {
  const { supabase, user } = await currentUser();
  if (!user) return { status: "error", message: LOG_IN };

  const parsed = entryIdSchema.safeParse({ id: rawId });
  if (!parsed.success) return { status: "error", message: NOT_FOUND };

  const outcome = await deleteProject(supabase, user.id, parsed.data.id);
  if (!outcome.ok) {
    return { status: "error", message: outcome.kind === "not_found" ? NOT_FOUND : GENERIC_ERROR };
  }

  await recordAuditEvent({
    actorId: user.id,
    action: "project.deleted",
    entityType: "project",
    entityId: parsed.data.id,
  });
  revalidatePath("/skills");
  return { status: "ok", message: "Project deleted." };
}
