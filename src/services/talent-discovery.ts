import "server-only";
import { createHash } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import type { EvidenceVerificationStatus } from "@/lib/validations/evidence";
import {
  evaluateDeterministicMatch,
  generateInterviewQuestions,
  type DeterministicMatchResult,
  type JobRequirement,
} from "@/lib/validations/talent-discovery";

export interface CandidateComparisonItem {
  applicationId: string;
  candidateName: string;
  match: DeterministicMatchResult;
  suggestedQuestions: string[];
  explanationConfigured: boolean;
  inputHash: string;
}

export async function loadJobTalentComparison(
  supabase: SupabaseClient,
  organizationId: string,
  jobId: string,
): Promise<{
  job: { id: string; title: string };
  requirements: JobRequirement[];
  candidates: CandidateComparisonItem[];
  explanationConfigured: boolean;
} | null> {
  const { data: job } = await supabase
    .from("opportunities")
    .select("id, title")
    .eq("id", jobId)
    .eq("organization_id", organizationId)
    .maybeSingle();

  if (!job) return null;

  const { data: reqRows } = await supabase
    .from("job_requirements")
    .select("id, label, importance, ambiguous, confirmed")
    .eq("opportunity_id", jobId)
    .order("importance", { ascending: true });

  const requirements: JobRequirement[] = (reqRows ?? []).map((r) => ({
    id: r.id as string,
    label: r.label as string,
    importance: r.importance as "must_have" | "nice_to_have",
    ambiguous: Boolean(r.ambiguous),
    confirmed: Boolean(r.confirmed),
  }));

  const { data: apps } = await supabase
    .from("applications")
    .select("id, applicant_id")
    .eq("opportunity_id", jobId)
    .neq("status", "withdrawn")
    .order("submitted_at", { ascending: true })
    .limit(4);

  const explanationConfigured = Boolean(process.env.LLM_API_KEY?.trim());
  const candidates: CandidateComparisonItem[] = [];
  if (!apps || apps.length === 0) {
    return { job: { id: job.id as string, title: job.title as string }, requirements, candidates, explanationConfigured };
  }

  // Profile data is owner-only under RLS. The applications above were read with the
  // recruiter's own session, so only applicants they may review are looked up here.
  const admin = createAdminSupabaseClient();

  for (const app of apps) {
    const userId = app.applicant_id as string | null;
    if (!userId) continue;

    const [{ data: profile }, { data: skillRows }, { data: evidenceRows }] = await Promise.all([
      admin.from("profiles").select("full_name").eq("id", userId).maybeSingle(),
      admin.from("candidate_skills").select("custom_name, skills(name)").eq("user_id", userId),
      admin
        .from("evidence")
        .select("id, title, verification_status")
        .eq("user_id", userId),
    ]);

    const skills = (skillRows ?? [])
      .map((r) => {
        const s = r.skills as { name?: string } | { name?: string }[] | null;
        return (Array.isArray(s) ? s[0]?.name : s?.name) ?? (r.custom_name as string | null);
      })
      .filter((n): n is string => Boolean(n));

    const evidence = (evidenceRows ?? []).map((e) => ({
      id: e.id as string,
      title: e.title as string,
      verification_status: e.verification_status as EvidenceVerificationStatus,
      skillNames: [] as string[],
    }));

    const match = evaluateDeterministicMatch(requirements, {
      skills: skills.length > 0 ? skills : null,
      evidence,
    });

    const inputHash = createHash("sha256")
      .update(JSON.stringify({ jobId, appId: app.id, requirements, skills }))
      .digest("hex")
      .slice(0, 16);

    candidates.push({
      applicationId: app.id as string,
      candidateName: (profile?.full_name as string | null) ?? `Applicant ${(app.id as string).slice(0, 8)}`,
      match,
      suggestedQuestions: generateInterviewQuestions(match.breakdown),
      explanationConfigured,
      inputHash,
    });
  }

  // Sort by confirmed must-have requirements met (never as an automated hiring recommendation).
  candidates.sort((a, b) => b.match.confirmedMustHavesMet - a.match.confirmedMustHavesMet);

  return {
    job: { id: job.id as string, title: job.title as string },
    requirements,
    candidates,
    explanationConfigured,
  };
}
