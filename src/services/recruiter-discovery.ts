import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { CandidateDiscoveryQuery } from "@/lib/validations/recruiter-discovery";
import { recordAuditEvent } from "@/services/audit";

export interface DiscoveredCandidateSummary {
  candidate_id: string;
  full_name: string | null;
  headline: string | null;
  location: string | null;
  work_mode: string | null;
  has_public_portfolio: boolean;
  public_handle: string | null;
  matched_skills: string[];
  verified_evidence_count: number;
}

const RATE_WINDOW_MS = 60_000;
const RATE_MAX_REQUESTS = 30;
const rateBuckets = new Map<string, number[]>();

export function checkDiscoveryRateLimit(actorId: string, nowMs = Date.now()): boolean {
  const cutoff = nowMs - RATE_WINDOW_MS;
  const recent = (rateBuckets.get(actorId) ?? []).filter((t) => t > cutoff);
  if (recent.length >= RATE_MAX_REQUESTS) {
    rateBuckets.set(actorId, recent);
    return false;
  }
  recent.push(nowMs);
  rateBuckets.set(actorId, recent);
  return true;
}

export async function searchDiscoverableCandidates(
  supabase: SupabaseClient,
  actorId: string,
  query: CandidateDiscoveryQuery,
): Promise<
  | { ok: true; results: DiscoveredCandidateSummary[]; page: number; pageSize: number }
  | { ok: false; message: string }
> {
  if (!checkDiscoveryRateLimit(actorId)) {
    return { ok: false, message: "Too many discovery searches. Please wait a minute and retry." };
  }

  const offset = (query.page - 1) * query.pageSize;
  const { data, error } = await supabase.rpc("search_discoverable_candidates", {
    p_skill: query.skill || null,
    p_location: query.location || null,
    p_work_mode: query.workMode || null,
    p_verification_status: query.verificationStatus || null,
    p_has_portfolio: query.hasPortfolio ?? null,
    p_limit: query.pageSize,
    p_offset: offset,
  });

  if (error) {
    console.error(JSON.stringify({ event: "recruiter_discovery.search_failed", code: error.code ?? "unknown" }));
    return {
      ok: false,
      message: "Candidate search could not be completed. Check that you belong to an organization, then try again.",
    };
  }

  const results = ((data ?? []) as DiscoveredCandidateSummary[]).map((row) => ({
    ...row,
    verified_evidence_count: Number(row.verified_evidence_count ?? 0),
    matched_skills: Array.isArray(row.matched_skills) ? row.matched_skills : [],
  }));

  return { ok: true, results, page: query.page, pageSize: query.pageSize };
}

export async function recordDiscoveryProfileView(
  actorId: string,
  candidateId: string,
): Promise<void> {
  await recordAuditEvent({
    actorId,
    action: "recruiter.discovery_profile_viewed",
    entityType: "profile",
    entityId: candidateId,
  });
}
