import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  OPPORTUNITIES_PAGE_SIZE,
  type OpportunityKind,
  type OpportunityWorkMode,
} from "@/lib/validations/opportunities";

export interface OpportunityRow {
  id: string;
  kind: OpportunityKind;
  title: string;
  summary: string;
  description: string;
  status: "draft" | "published" | "closed";
  work_mode: OpportunityWorkMode;
  locations: string[];
  experience_min_years: number | null;
  experience_max_years: number | null;
  compensation_text: string | null;
  deadline: string | null;
  published_at: string | null;
  is_sample: boolean;
}

export interface OpportunityFilters {
  q?: string;
  kind?: OpportunityKind | "";
  workMode?: OpportunityWorkMode | "";
  location?: string;
  page?: number;
}

function logFailure(event: string, error: { code?: string; name?: string } | null) {
  console.error(JSON.stringify({ event, code: error?.code ?? error?.name ?? "unknown" }));
}

const SELECT_OPP =
  "id, kind, title, summary, description, status, work_mode, locations, experience_min_years, experience_max_years, compensation_text, deadline, published_at, is_sample";

export async function loadPublishedOpportunities(
  supabase: SupabaseClient,
  filters: OpportunityFilters = {},
): Promise<{ items: OpportunityRow[]; total: number; page: number; totalPages: number } | null> {
  const page = Math.max(1, filters.page ?? 1);
  const from = (page - 1) * OPPORTUNITIES_PAGE_SIZE;
  const to = from + OPPORTUNITIES_PAGE_SIZE - 1;

  let query = supabase
    .from("opportunities")
    .select(SELECT_OPP, { count: "exact" })
    .eq("status", "published")
    .order("published_at", { ascending: false })
    .range(from, to);

  if (filters.q && filters.q.trim()) {
    query = query.textSearch("search_vector", filters.q.trim(), {
      type: "websearch",
      config: "english",
    });
  }
  if (filters.kind) {
    query = query.eq("kind", filters.kind);
  }
  if (filters.workMode) {
    query = query.eq("work_mode", filters.workMode);
  }
  if (filters.location && filters.location.trim()) {
    query = query.contains("locations", [filters.location.trim()]);
  }

  const { data, count, error } = await query;
  if (error) {
    logFailure("opportunities.list_failed", error);
    return null;
  }

  const total = count ?? 0;
  return {
    items: (data ?? []) as OpportunityRow[],
    total,
    page,
    totalPages: Math.max(1, Math.ceil(total / OPPORTUNITIES_PAGE_SIZE)),
  };
}

export async function loadOpportunityById(
  supabase: SupabaseClient,
  id: string,
): Promise<OpportunityRow | null> {
  const { data, error } = await supabase
    .from("opportunities")
    .select(SELECT_OPP)
    .eq("id", id)
    .maybeSingle();
  if (error) {
    logFailure("opportunities.load_one_failed", error);
    return null;
  }
  return (data as OpportunityRow | null) ?? null;
}

export async function loadSavedOpportunityIds(
  supabase: SupabaseClient,
  userId: string,
): Promise<string[] | null> {
  const { data, error } = await supabase
    .from("saved_opportunities")
    .select("opportunity_id")
    .eq("user_id", userId);
  if (error) {
    logFailure("saved_opportunities.ids_failed", error);
    return null;
  }
  return (data ?? []).map((r) => r.opportunity_id as string);
}

export async function loadSavedOpportunities(
  supabase: SupabaseClient,
  userId: string,
): Promise<OpportunityRow[] | null> {
  const { data, error } = await supabase
    .from("saved_opportunities")
    .select(`opportunity_id, opportunities ( ${SELECT_OPP} )`)
    .eq("user_id", userId)
    .order("created_at", { ascending: false });
  if (error) {
    logFailure("saved_opportunities.load_failed", error);
    return null;
  }
  const rows: OpportunityRow[] = [];
  for (const entry of data ?? []) {
    const opp = Array.isArray(entry.opportunities)
      ? entry.opportunities[0]
      : entry.opportunities;
    if (opp) rows.push(opp as OpportunityRow);
  }
  return rows;
}

export async function toggleSavedOpportunity(
  supabase: SupabaseClient,
  userId: string,
  opportunityId: string,
): Promise<{ ok: true; saved: boolean } | { ok: false }> {
  const { data: existing } = await supabase
    .from("saved_opportunities")
    .select("id")
    .eq("user_id", userId)
    .eq("opportunity_id", opportunityId)
    .maybeSingle();

  if (existing) {
    const { error } = await supabase
      .from("saved_opportunities")
      .delete()
      .eq("id", existing.id)
      .eq("user_id", userId);
    if (error) {
      logFailure("saved_opportunities.delete_failed", error);
      return { ok: false };
    }
    return { ok: true, saved: false };
  }

  const { error } = await supabase
    .from("saved_opportunities")
    .insert({ user_id: userId, opportunity_id: opportunityId });
  if (error) {
    logFailure("saved_opportunities.insert_failed", error);
    return { ok: false };
  }
  return { ok: true, saved: true };
}
