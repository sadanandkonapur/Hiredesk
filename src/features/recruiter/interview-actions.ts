"use server";

import { revalidatePath } from "next/cache";
import { requireAccess } from "@/lib/auth/guards";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import {
  addInterviewFeedbackSchema,
  scheduleInterviewSchema,
  type AddInterviewFeedbackInput,
  type ScheduleInterviewInput,
} from "@/lib/validations/interviews";
import { addInterviewFeedback, scheduleInterview } from "@/services/interviews";

export interface InterviewActionResult {
  status: "ok" | "error";
  message: string;
  warning?: string | null;
}

export async function scheduleInterviewAction(
  input: ScheduleInterviewInput,
): Promise<InterviewActionResult> {
  const access = await requireAccess("recruiter");
  if (!access.ok || !access.snapshot.userId) {
    return { status: "error", message: "Sign in as a recruiter to schedule interviews." };
  }

  const parsed = scheduleInterviewSchema.safeParse(input);
  if (!parsed.success) {
    return {
      status: "error",
      message: parsed.error.issues[0]?.message ?? "Invalid interview details.",
    };
  }

  const supabase = await createServerSupabaseClient();
  const res = await scheduleInterview(supabase, access.snapshot.userId, parsed.data);
  if (!res.ok) return { status: "error", message: res.message };

  revalidatePath(
    `/recruiter/orgs/${parsed.data.organizationId}/applications/${parsed.data.applicationId}`,
  );
  return {
    status: "ok",
    message: "Interview scheduled.",
    warning: res.conflictWarning,
  };
}

export async function addInterviewFeedbackAction(
  input: AddInterviewFeedbackInput,
): Promise<InterviewActionResult> {
  const access = await requireAccess("recruiter");
  if (!access.ok || !access.snapshot.userId) {
    return { status: "error", message: "Sign in as a recruiter to submit feedback." };
  }

  const parsed = addInterviewFeedbackSchema.safeParse(input);
  if (!parsed.success) {
    return { status: "error", message: parsed.error.issues[0]?.message ?? "Invalid feedback." };
  }

  const supabase = await createServerSupabaseClient();
  const res = await addInterviewFeedback(supabase, access.snapshot.userId, parsed.data);
  if (!res.ok) return { status: "error", message: res.message };

  return { status: "ok", message: "Interview feedback saved." };
}
