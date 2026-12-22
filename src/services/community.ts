import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  checkReportRateLimit,
  type CommunityPrivacyInput,
  type CreateTeamInput,
  type ModerationActionInput,
  type ReportInput,
} from "@/lib/validations/community";
import { recordAuditEvent } from "@/services/audit";
import { writeOwnProfileSettings } from "@/services/profile-settings";

export async function loadCommunityOverview(supabase: SupabaseClient, userId: string) {
  const [{ data: connections }, { data: teams }, { data: communities }, { data: settings }] =
    await Promise.all([
      supabase
        .from("connections")
        .select("id, requester_id, addressee_id, status, created_at")
        .order("created_at", { ascending: false })
        .limit(50),
      supabase
        .from("teams")
        .select("id, name, description, visibility, created_at")
        .order("created_at", { ascending: false })
        .limit(50),
      supabase
        .from("communities")
        .select("id, name, slug, description")
        .order("name", { ascending: true })
        .limit(50),
      supabase
        .from("profile_settings")
        .select("discoverable_collaborator, discoverable_mentor, discoverable_cofounder")
        .eq("user_id", userId)
        .maybeSingle(),
    ]);

  return {
    connections: (connections ?? []) as Array<{
      id: string;
      requester_id: string;
      addressee_id: string;
      status: string;
      created_at: string;
    }>,
    teams: (teams ?? []) as Array<{
      id: string;
      name: string;
      description: string | null;
      visibility: string;
      created_at: string;
    }>,
    communities: (communities ?? []) as Array<{
      id: string;
      name: string;
      slug: string;
      description: string | null;
    }>,
    privacy: {
      discoverableCollaborator: Boolean(settings?.discoverable_collaborator),
      discoverableMentor: Boolean(settings?.discoverable_mentor),
      discoverableCofounder: Boolean(settings?.discoverable_cofounder),
    },
  };
}

export async function createTeam(
  supabase: SupabaseClient,
  actorId: string,
  input: CreateTeamInput,
): Promise<{ ok: true; teamId: string } | { ok: false; message: string }> {
  const { data, error } = await supabase
    .from("teams")
    .insert({
      name: input.name,
      description: input.description || null,
      visibility: input.visibility,
      created_by: actorId,
    })
    .select("id")
    .single();

  if (error || !data) return { ok: false, message: "Could not create team." };

  await supabase.from("team_members").insert({
    team_id: data.id,
    user_id: actorId,
    role: "lead",
    status: "active",
  });

  return { ok: true, teamId: data.id as string };
}

export async function updateCommunityPrivacy(
  supabase: SupabaseClient,
  actorId: string,
  input: CommunityPrivacyInput,
): Promise<{ ok: true } | { ok: false; message: string }> {
  const { error } = await writeOwnProfileSettings(supabase, actorId, {
    discoverable_collaborator: input.discoverableCollaborator,
    discoverable_mentor: input.discoverableMentor,
    discoverable_cofounder: input.discoverableCofounder,
  });

  if (error) return { ok: false, message: "Could not update community privacy settings." };
  return { ok: true };
}

export async function submitReport(
  supabase: SupabaseClient,
  actorId: string,
  input: ReportInput,
): Promise<{ ok: true } | { ok: false; message: string }> {
  if (!checkReportRateLimit(actorId)) {
    return { ok: false, message: "Report rate limit reached. Please try again later." };
  }

  const { data, error } = await supabase
    .from("reports")
    .insert({
      reporter_id: actorId,
      target_type: input.targetType,
      target_id: input.targetId,
      reason_code: input.reasonCode,
      details: input.details || null,
    })
    .select("id")
    .single();

  if (error || !data) return { ok: false, message: "Could not submit report." };

  await recordAuditEvent({
    actorId,
    action: "community.report_submitted",
    entityType: "report",
    entityId: data.id as string,
    metadata: { targetType: input.targetType, reasonCode: input.reasonCode },
  });

  return { ok: true };
}

export async function reviewReportAsAdmin(
  supabase: SupabaseClient,
  adminId: string,
  input: ModerationActionInput,
): Promise<{ ok: true } | { ok: false; message: string }> {
  const nextStatus = input.action === "dismiss" ? "dismissed" : "actioned";
  const { error } = await supabase
    .from("reports")
    .update({
      status: nextStatus,
      moderation_action: input.action,
      reviewed_by: adminId,
      reviewed_at: new Date().toISOString(),
    })
    .eq("id", input.reportId);

  if (error) return { ok: false, message: "Could not update report." };

  await recordAuditEvent({
    actorId: adminId,
    action: "admin.report_moderated",
    entityType: "report",
    entityId: input.reportId,
    metadata: { action: input.action, status: nextStatus },
  });

  return { ok: true };
}
