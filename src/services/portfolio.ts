import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { isValidHandle } from "@/lib/validations/portfolio";
import { isDuplicateHandle, writeOwnProfileSettings } from "@/services/profile-settings";
import type { EvidenceType, EvidenceVerificationStatus } from "@/lib/validations/evidence";
import type { ProjectLinkValues } from "@/lib/validations/skills-projects";

export interface PortfolioSettingsRow {
  handle: string | null;
  public_profile: boolean;
  show_about: boolean;
  show_skills: boolean;
  show_projects: boolean;
  show_evidence: boolean;
}

export interface PublicPortfolioData {
  handle: string;
  profile: {
    full_name: string | null;
    headline: string | null;
    about: string | null;
    location: string | null;
    github_url: string | null;
    portfolio_url: string | null;
  };
  skills: Array<{
    name: string;
    proficiency: string | null;
    source: string;
  }>;
  projects: Array<{
    id: string;
    title: string;
    role: string | null;
    description: string | null;
    start_date: string | null;
    end_date: string | null;
    technologies: string[];
    links: ProjectLinkValues[];
  }>;
  evidence: Array<{
    id: string;
    title: string;
    description: string | null;
    evidence_type: EvidenceType;
    url: string | null;
    occurred_on: string | null;
    verification_status: EvidenceVerificationStatus;
  }>;
}

export const DEFAULT_PORTFOLIO_SETTINGS: PortfolioSettingsRow = {
  handle: null,
  public_profile: false,
  show_about: true,
  show_skills: true,
  show_projects: true,
  show_evidence: true,
};

function logFailure(event: string, error: { code?: string; name?: string } | null) {
  console.error(JSON.stringify({ event, code: error?.code ?? error?.name ?? "unknown" }));
}

export async function loadPortfolioSettings(
  supabase: SupabaseClient,
  userId: string,
): Promise<PortfolioSettingsRow | null> {
  const { data, error } = await supabase
    .from("profile_settings")
    .select("handle, public_profile, show_about, show_skills, show_projects, show_evidence")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) {
    logFailure("portfolio.settings_load_failed", error);
    return null;
  }
  return (data as PortfolioSettingsRow | null) ?? DEFAULT_PORTFOLIO_SETTINGS;
}

export async function savePortfolioSettings(
  supabase: SupabaseClient,
  userId: string,
  input: {
    handle: string | null;
    public_profile: boolean;
    show_about: boolean;
    show_skills: boolean;
    show_projects: boolean;
    show_evidence: boolean;
  },
): Promise<{ ok: true } | { ok: false; kind: "duplicate" | "error" }> {
  const { error } = await writeOwnProfileSettings(supabase, userId, input);
  if (error) {
    if (isDuplicateHandle(error)) return { ok: false, kind: "duplicate" };
    logFailure("portfolio.settings_save_failed", error);
    return { ok: false, kind: "error" };
  }
  return { ok: true };
}

/**
 * Restricted public read path. Calls the security-definer Postgres function
 * get_public_portfolio(p_handle), which returns only explicit public columns.
 */
export async function loadPublicPortfolioByHandle(
  handle: string,
): Promise<PublicPortfolioData | null> {
  const normalized = handle.trim().toLowerCase();
  if (!isValidHandle(normalized)) return null;

  try {
    const supabase = await createServerSupabaseClient();
    const { data, error } = await supabase.rpc("get_public_portfolio", {
      p_handle: normalized,
    });
    if (error) throw error;
    return data as PublicPortfolioData | null;
  } catch (error) {
    const code = error && typeof error === "object" && "code" in error
      && typeof error.code === "string" && /^[A-Z0-9]{3,12}$/.test(error.code)
      ? error.code : "unknown";
    logFailure("portfolio.public_rpc_failed", { code });
    throw new Error("Portfolio temporarily unavailable");
  }
}
