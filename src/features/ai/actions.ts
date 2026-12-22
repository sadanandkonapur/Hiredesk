"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import {
  careerRoadmapOutputSchema,
  interviewFeedbackOutputSchema,
  interviewPrepOutputSchema,
  jobAnalysisOutputSchema,
  profileImprovementOutputSchema,
  resumeImprovementOutputSchema,
  skillGapOutputSchema,
} from "@/lib/ai/schemas";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { runAiFeature } from "@/services/ai/runner";
import { recordAuditEvent } from "@/services/audit";
import { loadEvidenceList } from "@/services/evidence";
import { loadProfileDetails } from "@/services/profile";
import { loadCandidateSkills } from "@/services/skills-projects";

export type AiActionResult<T = unknown> =
  | { status: "ok"; data: T; message: string }
  | { status: "unavailable"; message: string }
  | { status: "error"; message: string };

const LOG_IN = "Log in to continue.";

async function currentUser() {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return { supabase, user };
}

export async function runProfileImprovementAction(): Promise<
  AiActionResult<z.infer<typeof profileImprovementOutputSchema>>
> {
  const { supabase, user } = await currentUser();
  if (!user) return { status: "error", message: LOG_IN };

  const profile = await loadProfileDetails(supabase, user.id);
  if (!profile) return { status: "error", message: "Could not load your profile." };

  const outcome = await runAiFeature({
    userId: user.id,
    feature: "profile_improvement",
    inputLabel: "confirmed_profile",
    input: {
      headline: profile.headline,
      about: profile.about,
      career_goals: profile.careerGoals,
    },
    schema: profileImprovementOutputSchema,
  });

  if (outcome.status === "unavailable") {
    return { status: "unavailable", message: outcome.message };
  }
  if (outcome.status !== "ok") {
    return { status: "error", message: outcome.message };
  }

  await recordAuditEvent({
    actorId: user.id,
    action: "ai.profile_improvement_run",
    entityType: "ai_run",
    entityId: outcome.runId,
  });

  return {
    status: "ok",
    data: outcome.data,
    message: "Suggestions generated. Review and apply only what you want.",
  };
}

export async function runSkillGapAction(raw: unknown): Promise<
  AiActionResult<z.infer<typeof skillGapOutputSchema>>
> {
  const { supabase, user } = await currentUser();
  if (!user) return { status: "error", message: LOG_IN };

  const parsed = z
    .object({ targetRoleDescription: z.string().trim().min(10).max(4000) })
    .safeParse(raw);
  if (!parsed.success) {
    return { status: "error", message: "Enter a role description (10–4000 characters)." };
  }

  const [skills, evidence] = await Promise.all([
    loadCandidateSkills(supabase, user.id),
    loadEvidenceList(supabase, user.id),
  ]);

  const outcome = await runAiFeature({
    userId: user.id,
    feature: "skill_gap",
    inputLabel: "skill_gap_context",
    input: {
      skills: (skills ?? []).map((s) => s.skill_name),
      evidence: (evidence ?? []).map((e) => ({ title: e.title, status: e.verification_status })),
      target_role_description: parsed.data.targetRoleDescription,
    },
    schema: skillGapOutputSchema,
  });

  if (outcome.status === "unavailable") return { status: "unavailable", message: outcome.message };
  if (outcome.status !== "ok") return { status: "error", message: outcome.message };
  return { status: "ok", data: outcome.data, message: "Skill gap analysis ready." };
}

export async function runCareerRoadmapAction(raw: unknown): Promise<
  AiActionResult<z.infer<typeof careerRoadmapOutputSchema>>
> {
  const { supabase, user } = await currentUser();
  if (!user) return { status: "error", message: LOG_IN };

  const parsed = z
    .object({
      goal: z.string().trim().min(5).max(300),
      hoursPerWeek: z.coerce.number().int().min(1).max(80),
    })
    .safeParse(raw);
  if (!parsed.success) {
    const goalIssue = parsed.error.issues.some((issue) => issue.path[0] === "goal");
    const hoursIssue = parsed.error.issues.some((issue) => issue.path[0] === "hoursPerWeek");
    if (goalIssue && hoursIssue) {
      return {
        status: "error",
        message: "Enter a career goal of at least 5 characters, and weekly hours from 1 to 80.",
      };
    }
    if (goalIssue) {
      return { status: "error", message: "Enter a career goal of at least 5 characters." };
    }
    return { status: "error", message: "Enter weekly hours from 1 to 80." };
  }

  const skills = await loadCandidateSkills(supabase, user.id);
  const outcome = await runAiFeature({
    userId: user.id,
    feature: "career_roadmap",
    inputLabel: "roadmap_context",
    input: {
      goal: parsed.data.goal,
      hours_per_week: parsed.data.hoursPerWeek,
      current_skills: (skills ?? []).map((s) => s.skill_name),
    },
    schema: careerRoadmapOutputSchema,
  });

  if (outcome.status === "unavailable") return { status: "unavailable", message: outcome.message };
  if (outcome.status !== "ok") return { status: "error", message: outcome.message };

  revalidatePath("/career-twin");
  return { status: "ok", data: outcome.data, message: "Career roadmap generated." };
}

export async function runJobAnalysisAction(raw: unknown): Promise<
  AiActionResult<z.infer<typeof jobAnalysisOutputSchema>>
> {
  const { user } = await currentUser();
  if (!user) return { status: "error", message: LOG_IN };

  const parsed = z.object({ jobDescription: z.string().trim().min(20).max(8000) }).safeParse(raw);
  if (!parsed.success) {
    return { status: "error", message: "Paste a job description (20–8000 characters)." };
  }

  const outcome = await runAiFeature({
    userId: user.id,
    feature: "job_analysis",
    inputLabel: "job_description",
    input: { job_description: parsed.data.jobDescription },
    schema: jobAnalysisOutputSchema,
  });

  if (outcome.status === "unavailable") return { status: "unavailable", message: outcome.message };
  if (outcome.status !== "ok") return { status: "error", message: outcome.message };
  return { status: "ok", data: outcome.data, message: "Job description analyzed." };
}

export async function runInterviewPrepAction(raw: unknown): Promise<
  AiActionResult<z.infer<typeof interviewPrepOutputSchema>>
> {
  const { supabase, user } = await currentUser();
  if (!user) return { status: "error", message: LOG_IN };

  const parsed = z.object({ targetRole: z.string().trim().min(2).max(160) }).safeParse(raw);
  if (!parsed.success) return { status: "error", message: "Enter a target role." };

  const skills = await loadCandidateSkills(supabase, user.id);
  const outcome = await runAiFeature({
    userId: user.id,
    feature: "interview_prep",
    inputLabel: "interview_prep_context",
    input: {
      target_role: parsed.data.targetRole,
      skills: (skills ?? []).map((s) => s.skill_name),
    },
    schema: interviewPrepOutputSchema,
  });

  if (outcome.status === "unavailable") return { status: "unavailable", message: outcome.message };
  if (outcome.status !== "ok") return { status: "error", message: outcome.message };
  return { status: "ok", data: outcome.data, message: "Practice questions generated." };
}

export async function runInterviewFeedbackAction(raw: unknown): Promise<
  AiActionResult<z.infer<typeof interviewFeedbackOutputSchema>>
> {
  const { user } = await currentUser();
  if (!user) return { status: "error", message: LOG_IN };

  const parsed = z
    .object({
      question: z.string().trim().min(5).max(400),
      answer: z.string().trim().min(10).max(4000),
    })
    .safeParse(raw);
  if (!parsed.success) return { status: "error", message: "Enter a question and practice answer." };

  const outcome = await runAiFeature({
    userId: user.id,
    feature: "interview_feedback",
    inputLabel: "practice_answer",
    input: parsed.data,
    schema: interviewFeedbackOutputSchema,
  });

  if (outcome.status === "unavailable") return { status: "unavailable", message: outcome.message };
  if (outcome.status !== "ok") return { status: "error", message: outcome.message };
  return { status: "ok", data: outcome.data, message: "Advisory feedback ready." };
}

export async function runResumeImprovementAction(raw: unknown): Promise<
  AiActionResult<z.infer<typeof resumeImprovementOutputSchema>>
> {
  const { user } = await currentUser();
  if (!user) return { status: "error", message: LOG_IN };

  const parsed = z.object({ bulletsText: z.string().trim().min(10).max(4000) }).safeParse(raw);
  if (!parsed.success) return { status: "error", message: "Paste bullet points to review." };

  const outcome = await runAiFeature({
    userId: user.id,
    feature: "resume_improvement",
    inputLabel: "resume_bullets",
    input: { bullets: parsed.data.bulletsText },
    schema: resumeImprovementOutputSchema,
  });

  if (outcome.status === "unavailable") return { status: "unavailable", message: outcome.message };
  if (outcome.status !== "ok") return { status: "error", message: outcome.message };
  return { status: "ok", data: outcome.data, message: "Wording suggestions ready." };
}
