import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import type {
  EvidenceType,
  EvidenceVerificationStatus,
  EvidenceVisibility,
} from "@/lib/validations/evidence";

export interface EvidenceSkillTag {
  skill_id: string;
  name: string;
}

export interface EvidenceRow {
  id: string;
  title: string;
  description: string | null;
  evidence_type: EvidenceType;
  url: string | null;
  storage_path: string | null;
  occurred_on: string | null;
  source: "self_reported";
  verification_status: EvidenceVerificationStatus;
  verified_by: string | null;
  verified_at: string | null;
  visibility: EvidenceVisibility;
  created_at: string;
  skills: EvidenceSkillTag[];
}

export type EvidenceServiceOutcome<T = void> =
  | { ok: true; data: T }
  | { ok: false; kind: "not_found" | "error" };

function logFailure(event: string, error: { code?: string; name?: string } | null) {
  console.error(JSON.stringify({ event, code: error?.code ?? error?.name ?? "unknown" }));
}

interface RawEvidenceRow {
  id: string;
  title: string;
  description: string | null;
  evidence_type: EvidenceType;
  url: string | null;
  storage_path: string | null;
  occurred_on: string | null;
  source: "self_reported";
  verification_status: EvidenceVerificationStatus;
  verified_by: string | null;
  verified_at: string | null;
  visibility: EvidenceVisibility;
  created_at: string;
  evidence_skills?: Array<{
    skill_id: string;
    skills: { name: string } | { name: string }[] | null;
  }>;
}

function mapEvidenceRow(raw: RawEvidenceRow): EvidenceRow {
  const skills: EvidenceSkillTag[] = (raw.evidence_skills ?? []).map((es) => {
    const joined = Array.isArray(es.skills) ? es.skills[0] ?? null : es.skills;
    return {
      skill_id: es.skill_id,
      name: joined?.name ?? "",
    };
  });
  return {
    id: raw.id,
    title: raw.title,
    description: raw.description,
    evidence_type: raw.evidence_type,
    url: raw.url,
    storage_path: raw.storage_path,
    occurred_on: raw.occurred_on,
    source: raw.source,
    verification_status: raw.verification_status,
    verified_by: raw.verified_by,
    verified_at: raw.verified_at,
    visibility: raw.visibility,
    created_at: raw.created_at,
    skills,
  };
}

const SELECT_EVIDENCE =
  "id, title, description, evidence_type, url, storage_path, occurred_on, source, verification_status, verified_by, verified_at, visibility, created_at, evidence_skills ( skill_id, skills ( name ) )";

export async function loadEvidenceList(
  supabase: SupabaseClient,
  userId: string,
): Promise<EvidenceRow[] | null> {
  const { data, error } = await supabase
    .from("evidence")
    .select(SELECT_EVIDENCE)
    .eq("user_id", userId)
    .order("created_at", { ascending: false });
  if (error) {
    logFailure("evidence.load_list_failed", error);
    return null;
  }
  return ((data ?? []) as RawEvidenceRow[]).map(mapEvidenceRow);
}

export async function loadEvidenceById(
  supabase: SupabaseClient,
  userId: string,
  id: string,
): Promise<EvidenceRow | null> {
  const { data, error } = await supabase
    .from("evidence")
    .select(SELECT_EVIDENCE)
    .eq("id", id)
    .eq("user_id", userId)
    .maybeSingle();
  if (error) {
    logFailure("evidence.load_one_failed", error);
    return null;
  }
  return data ? mapEvidenceRow(data as RawEvidenceRow) : null;
}

export async function saveEvidence(
  supabase: SupabaseClient,
  userId: string,
  input: {
    id?: string;
    title: string;
    description: string | null;
    evidence_type: EvidenceType;
    url: string;
    occurred_on: string | null;
    visibility: EvidenceVisibility;
    skillIds: string[];
  },
): Promise<EvidenceServiceOutcome<{ id: string }>> {
  let evidenceId = input.id;

  if (evidenceId) {
    const { data, error } = await supabase
      .from("evidence")
      .update({
        title: input.title,
        description: input.description,
        evidence_type: input.evidence_type,
        url: input.url,
        occurred_on: input.occurred_on,
        visibility: input.visibility,
      })
      .eq("id", evidenceId)
      .eq("user_id", userId)
      .select("id");
    if (error) {
      logFailure("evidence.update_failed", error);
      return { ok: false, kind: "error" };
    }
    if (!data?.[0]) return { ok: false, kind: "not_found" };
  } else {
    const { data, error } = await supabase
      .from("evidence")
      .insert({
        user_id: userId,
        title: input.title,
        description: input.description,
        evidence_type: input.evidence_type,
        url: input.url,
        storage_path: null,
        occurred_on: input.occurred_on,
        source: "self_reported",
        verification_status: "unverified",
        verified_by: null,
        verified_at: null,
        visibility: input.visibility,
      })
      .select("id")
      .single();
    if (error) {
      logFailure("evidence.insert_failed", error);
      return { ok: false, kind: "error" };
    }
    evidenceId = data.id;
  }

  // Sync linked skills (replace set).
  const { error: clearErr } = await supabase
    .from("evidence_skills")
    .delete()
    .eq("evidence_id", evidenceId);
  if (clearErr) {
    logFailure("evidence_skills.clear_failed", clearErr);
    return { ok: false, kind: "error" };
  }

  const uniqueSkillIds = Array.from(new Set(input.skillIds));
  if (uniqueSkillIds.length > 0) {
    const { error: linkErr } = await supabase
      .from("evidence_skills")
      .insert(uniqueSkillIds.map((skill_id) => ({ evidence_id: evidenceId, skill_id })));
    if (linkErr) {
      logFailure("evidence_skills.insert_failed", linkErr);
      return { ok: false, kind: "error" };
    }
  }

  return { ok: true, data: { id: evidenceId! } };
}

export async function deleteEvidence(
  supabase: SupabaseClient,
  userId: string,
  id: string,
): Promise<EvidenceServiceOutcome> {
  const { data, error } = await supabase
    .from("evidence")
    .delete()
    .eq("id", id)
    .eq("user_id", userId)
    .select("id");
  if (error) {
    logFailure("evidence.delete_failed", error);
    return { ok: false, kind: "error" };
  }
  if (!data || data.length === 0) return { ok: false, kind: "not_found" };
  return { ok: true, data: undefined };
}

/**
 * Server-only verification status updater. NOT exposed to any Server Action,
 * API route, or UI in Phase 3.4. Verification workflows are designed in Phase 6.
 */
export async function setEvidenceVerificationStatusServerOnly(params: {
  evidenceId: string;
  status: EvidenceVerificationStatus;
  verifiedBy: string | null;
}): Promise<boolean> {
  const admin = createAdminSupabaseClient();
  const isVerified = params.status === "verified";
  const { error } = await admin
    .from("evidence")
    .update({
      verification_status: params.status,
      verified_by: isVerified ? params.verifiedBy : null,
      verified_at: isVerified ? new Date().toISOString() : null,
    })
    .eq("id", params.evidenceId);
  if (error) {
    logFailure("evidence.verify_failed", error);
    return false;
  }
  return true;
}
