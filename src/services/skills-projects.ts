import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  ProjectLinkValues,
  ProjectVisibility,
  SkillCategory,
  SkillProficiency,
} from "@/lib/validations/skills-projects";

export interface CatalogSkillRow {
  id: string;
  name: string;
  slug: string;
  category: SkillCategory;
}

export interface CandidateSkillRow {
  id: string;
  skill_id: string | null;
  custom_name: string | null;
  proficiency: SkillProficiency | null;
  source: "self_reported";
  needs_normalization: boolean;
  skill_name: string;
  skill_category: SkillCategory | null;
}

export interface SoftSkillRow {
  id: string;
  name: string;
  source: "self_reported";
}

export interface ProjectRow {
  id: string;
  title: string;
  description: string | null;
  role: string | null;
  start_date: string | null;
  end_date: string | null;
  technologies: string[];
  links: ProjectLinkValues[];
  visibility: ProjectVisibility;
}

export type ServiceOutcome<T = void> =
  | { ok: true; data: T }
  | { ok: false; kind: "not_found" | "duplicate" | "error" };

function logFailure(event: string, error: { code?: string; name?: string } | null) {
  console.error(JSON.stringify({ event, code: error?.code ?? error?.name ?? "unknown" }));
}

export async function loadSkillCatalog(supabase: SupabaseClient): Promise<CatalogSkillRow[] | null> {
  const { data, error } = await supabase
    .from("skills")
    .select("id, name, slug, category")
    .eq("is_active", true)
    .order("category", { ascending: true })
    .order("name", { ascending: true });
  if (error) {
    logFailure("skills.catalog_load_failed", error);
    return null;
  }
  return (data ?? []) as CatalogSkillRow[];
}

interface RawCandidateSkill {
  id: string;
  skill_id: string | null;
  custom_name: string | null;
  proficiency: SkillProficiency | null;
  source: "self_reported";
  needs_normalization: boolean;
  skills: { name: string; category: SkillCategory } | { name: string; category: SkillCategory }[] | null;
}

export async function loadCandidateSkills(
  supabase: SupabaseClient,
  userId: string,
): Promise<CandidateSkillRow[] | null> {
  const { data, error } = await supabase
    .from("candidate_skills")
    .select("id, skill_id, custom_name, proficiency, source, needs_normalization, skills ( name, category )")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });
  if (error) {
    logFailure("candidate_skills.load_failed", error);
    return null;
  }
  return ((data ?? []) as RawCandidateSkill[]).map((row) => {
    const joined = Array.isArray(row.skills) ? row.skills[0] ?? null : row.skills;
    return {
      id: row.id,
      skill_id: row.skill_id,
      custom_name: row.custom_name,
      proficiency: row.proficiency,
      source: row.source,
      needs_normalization: row.needs_normalization,
      skill_name: joined?.name ?? row.custom_name ?? "",
      skill_category: joined?.category ?? null,
    };
  });
}

export async function addCatalogSkill(
  supabase: SupabaseClient,
  userId: string,
  input: { skillId: string; proficiency: SkillProficiency | null },
): Promise<ServiceOutcome<{ id: string }>> {
  const { data, error } = await supabase
    .from("candidate_skills")
    .insert({
      user_id: userId,
      skill_id: input.skillId,
      custom_name: null,
      proficiency: input.proficiency,
      source: "self_reported",
      needs_normalization: false,
    })
    .select("id")
    .single();
  if (error) {
    if (error.code === "23505") return { ok: false, kind: "duplicate" };
    logFailure("candidate_skills.catalog_insert_failed", error);
    return { ok: false, kind: "error" };
  }
  return { ok: true, data: { id: data.id } };
}

export async function addCustomSkill(
  supabase: SupabaseClient,
  userId: string,
  input: { customName: string; proficiency: SkillProficiency | null },
): Promise<ServiceOutcome<{ id: string }>> {
  const { data, error } = await supabase
    .from("candidate_skills")
    .insert({
      user_id: userId,
      skill_id: null,
      custom_name: input.customName,
      proficiency: input.proficiency,
      source: "self_reported",
      needs_normalization: true,
    })
    .select("id")
    .single();
  if (error) {
    if (error.code === "23505") return { ok: false, kind: "duplicate" };
    logFailure("candidate_skills.custom_insert_failed", error);
    return { ok: false, kind: "error" };
  }
  return { ok: true, data: { id: data.id } };
}

export async function updateCandidateSkillProficiency(
  supabase: SupabaseClient,
  userId: string,
  id: string,
  proficiency: SkillProficiency | null,
): Promise<ServiceOutcome> {
  const { data, error } = await supabase
    .from("candidate_skills")
    .update({ proficiency })
    .eq("id", id)
    .eq("user_id", userId)
    .select("id");
  if (error) {
    logFailure("candidate_skills.update_failed", error);
    return { ok: false, kind: "error" };
  }
  if (!data || data.length === 0) return { ok: false, kind: "not_found" };
  return { ok: true, data: undefined };
}

export async function deleteCandidateSkill(
  supabase: SupabaseClient,
  userId: string,
  id: string,
): Promise<ServiceOutcome> {
  const { data, error } = await supabase
    .from("candidate_skills")
    .delete()
    .eq("id", id)
    .eq("user_id", userId)
    .select("id");
  if (error) {
    logFailure("candidate_skills.delete_failed", error);
    return { ok: false, kind: "error" };
  }
  if (!data || data.length === 0) return { ok: false, kind: "not_found" };
  return { ok: true, data: undefined };
}

export async function loadSoftSkills(
  supabase: SupabaseClient,
  userId: string,
): Promise<SoftSkillRow[] | null> {
  const { data, error } = await supabase
    .from("soft_skills")
    .select("id, name, source")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });
  if (error) {
    logFailure("soft_skills.load_failed", error);
    return null;
  }
  return (data ?? []) as SoftSkillRow[];
}

export async function addSoftSkill(
  supabase: SupabaseClient,
  userId: string,
  name: string,
): Promise<ServiceOutcome<{ id: string }>> {
  const { data, error } = await supabase
    .from("soft_skills")
    .insert({ user_id: userId, name, source: "self_reported" })
    .select("id")
    .single();
  if (error) {
    if (error.code === "23505") return { ok: false, kind: "duplicate" };
    logFailure("soft_skills.insert_failed", error);
    return { ok: false, kind: "error" };
  }
  return { ok: true, data: { id: data.id } };
}

export async function deleteSoftSkill(
  supabase: SupabaseClient,
  userId: string,
  id: string,
): Promise<ServiceOutcome> {
  const { data, error } = await supabase
    .from("soft_skills")
    .delete()
    .eq("id", id)
    .eq("user_id", userId)
    .select("id");
  if (error) {
    logFailure("soft_skills.delete_failed", error);
    return { ok: false, kind: "error" };
  }
  if (!data || data.length === 0) return { ok: false, kind: "not_found" };
  return { ok: true, data: undefined };
}

export async function loadProjects(
  supabase: SupabaseClient,
  userId: string,
): Promise<ProjectRow[] | null> {
  const { data, error } = await supabase
    .from("projects")
    .select("id, title, description, role, start_date, end_date, technologies, links, visibility")
    .eq("user_id", userId)
    .order("start_date", { ascending: false, nullsFirst: false })
    .order("created_at", { ascending: false });
  if (error) {
    logFailure("projects.load_failed", error);
    return null;
  }
  return (data ?? []) as ProjectRow[];
}

export async function saveProject(
  supabase: SupabaseClient,
  userId: string,
  input: {
    id?: string;
    title: string;
    description: string | null;
    role: string | null;
    start_date: string | null;
    end_date: string | null;
    technologies: string[];
    links: ProjectLinkValues[];
    visibility: ProjectVisibility;
  },
): Promise<ServiceOutcome<{ id: string }>> {
  const row = {
    title: input.title,
    description: input.description,
    role: input.role,
    start_date: input.start_date,
    end_date: input.end_date,
    technologies: input.technologies,
    links: input.links,
    visibility: input.visibility,
  };

  if (input.id) {
    const { data, error } = await supabase
      .from("projects")
      .update(row)
      .eq("id", input.id)
      .eq("user_id", userId)
      .select("id");
    if (error) {
      logFailure("projects.update_failed", error);
      return { ok: false, kind: "error" };
    }
    const updated = data?.[0];
    if (!updated) return { ok: false, kind: "not_found" };
    return { ok: true, data: { id: updated.id } };
  }

  const { data, error } = await supabase
    .from("projects")
    .insert({ user_id: userId, ...row })
    .select("id")
    .single();
  if (error) {
    logFailure("projects.insert_failed", error);
    return { ok: false, kind: "error" };
  }
  return { ok: true, data: { id: data.id } };
}

export async function deleteProject(
  supabase: SupabaseClient,
  userId: string,
  id: string,
): Promise<ServiceOutcome> {
  const { data, error } = await supabase
    .from("projects")
    .delete()
    .eq("id", id)
    .eq("user_id", userId)
    .select("id");
  if (error) {
    logFailure("projects.delete_failed", error);
    return { ok: false, kind: "error" };
  }
  if (!data || data.length === 0) return { ok: false, kind: "not_found" };
  return { ok: true, data: undefined };
}
