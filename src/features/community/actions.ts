"use server";

import { revalidatePath } from "next/cache";
import { requireAccess } from "@/lib/auth/guards";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import {
  communityPrivacySchema,
  createTeamSchema,
  moderationActionSchema,
  reportSchema,
  type CommunityPrivacyInput,
  type CreateTeamInput,
  type ModerationActionInput,
  type ReportInput,
} from "@/lib/validations/community";
import {
  createTeam,
  reviewReportAsAdmin,
  submitReport,
  updateCommunityPrivacy,
} from "@/services/community";

export interface CommunityActionResult {
  status: "ok" | "error";
  message: string;
}

export async function createTeamAction(input: CreateTeamInput): Promise<CommunityActionResult> {
  const access = await requireAccess("individual");
  if (!access.ok || !access.snapshot.userId) {
    return { status: "error", message: "Sign in to create a team." };
  }
  const parsed = createTeamSchema.safeParse(input);
  if (!parsed.success) {
    return { status: "error", message: parsed.error.issues[0]?.message ?? "Invalid team." };
  }
  const supabase = await createServerSupabaseClient();
  const res = await createTeam(supabase, access.snapshot.userId, parsed.data);
  if (!res.ok) return { status: "error", message: res.message };
  revalidatePath("/community");
  return { status: "ok", message: "Team created." };
}

export async function updateCommunityPrivacyAction(
  input: CommunityPrivacyInput,
): Promise<CommunityActionResult> {
  const access = await requireAccess("individual");
  if (!access.ok || !access.snapshot.userId) {
    return { status: "error", message: "Sign in to update privacy settings." };
  }
  const parsed = communityPrivacySchema.safeParse(input);
  if (!parsed.success) return { status: "error", message: "Invalid privacy settings." };
  const supabase = await createServerSupabaseClient();
  const res = await updateCommunityPrivacy(supabase, access.snapshot.userId, parsed.data);
  if (!res.ok) return { status: "error", message: res.message };
  revalidatePath("/community");
  return { status: "ok", message: "Community discovery preferences saved." };
}

export async function submitReportAction(input: ReportInput): Promise<CommunityActionResult> {
  const access = await requireAccess("individual");
  if (!access.ok || !access.snapshot.userId) {
    return { status: "error", message: "Sign in to submit a report." };
  }
  const parsed = reportSchema.safeParse(input);
  if (!parsed.success) {
    return { status: "error", message: parsed.error.issues[0]?.message ?? "Invalid report." };
  }
  const supabase = await createServerSupabaseClient();
  const res = await submitReport(supabase, access.snapshot.userId, parsed.data);
  if (!res.ok) return { status: "error", message: res.message };
  return { status: "ok", message: "Report submitted for moderation review." };
}

export async function reviewReportAsAdminAction(
  input: ModerationActionInput,
): Promise<CommunityActionResult> {
  const access = await requireAccess("admin");
  if (!access.ok || !access.snapshot.userId) {
    return { status: "error", message: "Platform admin access required." };
  }
  const parsed = moderationActionSchema.safeParse(input);
  if (!parsed.success) return { status: "error", message: "Invalid moderation action." };
  const supabase = await createServerSupabaseClient();
  const res = await reviewReportAsAdmin(supabase, access.snapshot.userId, parsed.data);
  if (!res.ok) return { status: "error", message: res.message };
  revalidatePath("/admin/moderation");
  return { status: "ok", message: "Moderation decision recorded." };
}
