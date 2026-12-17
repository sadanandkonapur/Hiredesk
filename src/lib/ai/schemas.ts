import { z } from "zod";

/**
 * Zod output schemas for all Phase 5 AI Career Twin features.
 * Zod strips unknown fields by default, preventing prompt injection from
 * smuggling extra properties (such as verification_status).
 */

export const AI_FEATURES = [
  "resume_extraction",
  "profile_improvement",
  "skill_gap",
  "career_roadmap",
  "opportunity_explanation",
  "job_analysis",
  "interview_prep",
  "interview_feedback",
  "resume_improvement",
] as const;
export type AiFeature = (typeof AI_FEATURES)[number];

export const resumeExtractionOutputSchema = z.object({
  full_name: z.object({ value: z.string().max(120), source_excerpt: z.string().min(1).max(300) }).nullable(),
  headline: z.object({ value: z.string().max(160), source_excerpt: z.string().min(1).max(300) }).nullable(),
  skills: z
    .array(
      z.object({
        name: z.string().min(1).max(80),
        source_excerpt: z.string().min(1).max(300),
      }),
    )
    .max(30),
  projects: z
    .array(
      z.object({
        title: z.string().min(1).max(160),
        summary: z.string().max(500),
        source_excerpt: z.string().min(1).max(300),
      }),
    )
    .max(15),
});

export const profileImprovementOutputSchema = z.object({
  suggested_headline: z.string().min(1).max(160).nullable(),
  suggested_about: z.string().min(1).max(2000).nullable(),
  basis: z.array(z.string().min(1).max(200)).min(1).max(10),
});

export const skillGapOutputSchema = z.object({
  skills_present: z
    .array(
      z.object({
        skill: z.string().min(1).max(80),
        evidence_ref: z.string().min(1).max(200),
      }),
    )
    .max(30),
  skills_missing: z
    .array(
      z.object({
        skill: z.string().min(1).max(80),
        gap_note: z.string().min(1).max(300),
      }),
    )
    .max(30),
  limitations_note: z.string().min(1).max(500),
});

export const careerRoadmapOutputSchema = z.object({
  steps: z
    .array(
      z.object({
        description: z.string().min(1).max(500),
        reason: z.string().min(1).max(500),
        suggested_evidence_type: z.enum([
          "project",
          "github_repo",
          "live_demo",
          "certificate",
          "work_sample",
          "challenge",
          "contribution",
          "achievement",
        ]),
      }),
    )
    .min(1)
    .max(12),
});

export const jobAnalysisOutputSchema = z.object({
  required_skills: z.array(z.string().min(1).max(80)).max(25),
  preferred_skills: z.array(z.string().min(1).max(80)).max(25),
  seniority_signal: z.string().min(1).max(120),
  missing_information: z.array(z.string().min(1).max(200)).max(15),
});

export const interviewPrepOutputSchema = z.object({
  questions: z
    .array(
      z.object({
        question: z.string().min(1).max(400),
        skill_focus: z.string().min(1).max(80),
        why_asked: z.string().min(1).max(300),
      }),
    )
    .min(1)
    .max(10),
});

export const interviewFeedbackOutputSchema = z.object({
  clarity: z.string().min(1).max(400),
  relevance: z.string().min(1).max(400),
  missing_points: z.array(z.string().min(1).max(200)).max(10),
  advisory_note: z.string().min(1).max(300),
});

export const resumeImprovementOutputSchema = z.object({
  suggestions: z
    .array(
      z.object({
        original: z.string().min(1).max(400),
        improved: z.string().min(1).max(400),
        source_fact: z.string().trim().min(1, "Every suggestion must cite a source fact.").max(300),
      }),
    )
    .max(15),
});
