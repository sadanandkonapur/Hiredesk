"use server";

import { revalidatePath } from "next/cache";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import {
  acceptInvitationSchema,
  canChangeMemberRole,
  canEditOrgProfile,
  canRemoveMember,
  canRevokeInvitation,
  changeMemberRoleSchema,
  createOrganizationSchema,
  inviteMemberSchema,
  removeMemberSchema,
  revokeInvitationSchema,
  updateOrganizationProfileSchema,
  type OrgRole,
} from "@/lib/validations/organizations";
import { recordAuditEvent } from "@/services/audit";
import {
  acceptInvitation,
  createInvitation,
  createOrganization,
  loadActorOrgRole,
  removeMember,
  revokeInvitation,
  updateMemberRole,
  updateOrganizationProfile,
} from "@/services/organizations";

export type OrganizationActionResult =
  | { status: "ok"; message: string; inviteToken?: string }
  | { status: "error"; message: string };

const LOG_IN = "Log in to continue.";
const GENERIC_ERROR = "Something went wrong. Try again.";

async function currentUser() {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return { supabase, user };
}

export async function createOrganizationAction(raw: unknown): Promise<OrganizationActionResult> {
  const { supabase, user } = await currentUser();
  if (!user) return { status: "error", message: LOG_IN };

  const parsed = createOrganizationSchema.safeParse(raw);
  if (!parsed.success) {
    return { status: "error", message: parsed.error.issues[0]?.message ?? "Check your input." };
  }

  const outcome = await createOrganization(supabase, user.id, {
    name: parsed.data.name,
    slug: parsed.data.slug,
    website: parsed.data.website || null,
    description: parsed.data.description || null,
  });

  if (!outcome.ok) {
    if (outcome.kind === "duplicate") {
      return { status: "error", message: "That organization slug is already taken." };
    }
    return { status: "error", message: GENERIC_ERROR };
  }

  await recordAuditEvent({
    actorId: user.id,
    action: "organization.created",
    entityType: "organization",
    entityId: outcome.id,
  });

  revalidatePath("/recruiter");
  return { status: "ok", message: "Organization created." };
}

export async function inviteMemberAction(raw: unknown): Promise<OrganizationActionResult> {
  const { supabase, user } = await currentUser();
  if (!user) return { status: "error", message: LOG_IN };

  const parsed = inviteMemberSchema.safeParse(raw);
  if (!parsed.success) {
    return { status: "error", message: parsed.error.issues[0]?.message ?? "Check your input." };
  }

  const outcome = await createInvitation(supabase, user.id, parsed.data);
  if (!outcome.ok) {
    if (outcome.kind === "forbidden") {
      return { status: "error", message: "Only organization owners and admins can invite members." };
    }
    return { status: "error", message: GENERIC_ERROR };
  }

  await recordAuditEvent({
    actorId: user.id,
    action: "organization.invitation_created",
    entityType: "organization_invitation",
    entityId: outcome.id,
    metadata: { role: parsed.data.role },
  });

  revalidatePath("/recruiter");
  return {
    status: "ok",
    message: "Invitation created. Share the one-time token below with the invited teammate.",
    inviteToken: outcome.rawToken,
  };
}

export async function acceptInvitationAction(raw: unknown): Promise<OrganizationActionResult> {
  const { user } = await currentUser();
  if (!user || !user.email || !user.email_confirmed_at) {
    return { status: "error", message: "A verified email address is required to accept invitations." };
  }

  const parsed = acceptInvitationSchema.safeParse(raw);
  if (!parsed.success) {
    return { status: "error", message: parsed.error.issues[0]?.message ?? "Invalid token." };
  }

  const outcome = await acceptInvitation(user.id, user.email, parsed.data.token);
  if (!outcome.ok) {
    if (outcome.kind === "email_mismatch") {
      return {
        status: "error",
        message: "This invitation was issued for a different email address.",
      };
    }
    if (outcome.kind === "invalid") {
      return { status: "error", message: "This invitation is invalid, expired, or already used." };
    }
    return { status: "error", message: GENERIC_ERROR };
  }

  await recordAuditEvent({
    actorId: user.id,
    action: "organization.invitation_accepted",
    entityType: "organization",
    entityId: outcome.organizationId,
  });

  revalidatePath("/recruiter");
  return { status: "ok", message: "Invitation accepted. You are now a member of the organization." };
}

export async function updateOrganizationProfileAction(
  raw: unknown,
): Promise<OrganizationActionResult> {
  const { supabase, user } = await currentUser();
  if (!user) return { status: "error", message: LOG_IN };

  const parsed = updateOrganizationProfileSchema.safeParse(raw);
  if (!parsed.success) {
    return { status: "error", message: parsed.error.issues[0]?.message ?? "Check your input." };
  }

  const actorRole = await loadActorOrgRole(supabase, parsed.data.organizationId, user.id);
  if (!actorRole || !canEditOrgProfile(actorRole)) {
    return { status: "error", message: "Only organization owners and admins can edit the profile." };
  }

  const ok = await updateOrganizationProfile(supabase, parsed.data.organizationId, {
    name: parsed.data.name,
    website: parsed.data.website || null,
    description: parsed.data.description || null,
  });
  if (!ok) return { status: "error", message: GENERIC_ERROR };

  await recordAuditEvent({
    actorId: user.id,
    action: "organization.profile_updated",
    entityType: "organization",
    entityId: parsed.data.organizationId,
  });
  revalidatePath("/recruiter");
  revalidatePath(`/recruiter/orgs/${parsed.data.organizationId}`);
  return { status: "ok", message: "Organization profile updated." };
}

export async function changeMemberRoleAction(raw: unknown): Promise<OrganizationActionResult> {
  const { supabase, user } = await currentUser();
  if (!user) return { status: "error", message: LOG_IN };

  const parsed = changeMemberRoleSchema.safeParse(raw);
  if (!parsed.success) return { status: "error", message: "Invalid member role update." };

  const actorRole = await loadActorOrgRole(supabase, parsed.data.organizationId, user.id);
  const { data: target } = await supabase
    .from("organization_members")
    .select("role")
    .eq("id", parsed.data.memberId)
    .eq("organization_id", parsed.data.organizationId)
    .maybeSingle();

  if (
    !actorRole ||
    !target ||
    !canChangeMemberRole(actorRole, target.role as OrgRole, parsed.data.role)
  ) {
    return { status: "error", message: "You do not have permission to make that role change." };
  }

  const ok = await updateMemberRole(
    supabase,
    parsed.data.organizationId,
    parsed.data.memberId,
    parsed.data.role,
  );
  if (!ok) return { status: "error", message: GENERIC_ERROR };

  await recordAuditEvent({
    actorId: user.id,
    action: "organization.member_role_changed",
    entityType: "organization_member",
    entityId: parsed.data.memberId,
    metadata: { new_role: parsed.data.role },
  });
  revalidatePath(`/recruiter/orgs/${parsed.data.organizationId}`);
  return { status: "ok", message: "Member role updated." };
}

export async function removeMemberAction(raw: unknown): Promise<OrganizationActionResult> {
  const { supabase, user } = await currentUser();
  if (!user) return { status: "error", message: LOG_IN };

  const parsed = removeMemberSchema.safeParse(raw);
  if (!parsed.success) return { status: "error", message: "Invalid member." };

  const actorRole = await loadActorOrgRole(supabase, parsed.data.organizationId, user.id);
  const { data: target } = await supabase
    .from("organization_members")
    .select("role")
    .eq("id", parsed.data.memberId)
    .eq("organization_id", parsed.data.organizationId)
    .maybeSingle();

  if (!actorRole || !target || !canRemoveMember(actorRole, target.role as OrgRole)) {
    return { status: "error", message: "You do not have permission to remove this member." };
  }

  const ok = await removeMember(supabase, parsed.data.organizationId, parsed.data.memberId);
  if (!ok) return { status: "error", message: GENERIC_ERROR };

  await recordAuditEvent({
    actorId: user.id,
    action: "organization.member_removed",
    entityType: "organization_member",
    entityId: parsed.data.memberId,
  });
  revalidatePath(`/recruiter/orgs/${parsed.data.organizationId}`);
  return { status: "ok", message: "Member removed." };
}

export async function revokeInvitationAction(raw: unknown): Promise<OrganizationActionResult> {
  const { supabase, user } = await currentUser();
  if (!user) return { status: "error", message: LOG_IN };

  const parsed = revokeInvitationSchema.safeParse(raw);
  if (!parsed.success) return { status: "error", message: "Invalid invitation." };

  const actorRole = await loadActorOrgRole(supabase, parsed.data.organizationId, user.id);
  if (!actorRole || !canRevokeInvitation(actorRole)) {
    return { status: "error", message: "Only owners and admins can revoke invitations." };
  }

  const ok = await revokeInvitation(
    supabase,
    parsed.data.organizationId,
    parsed.data.invitationId,
  );
  if (!ok) return { status: "error", message: GENERIC_ERROR };

  await recordAuditEvent({
    actorId: user.id,
    action: "organization.invitation_revoked",
    entityType: "organization_invitation",
    entityId: parsed.data.invitationId,
  });
  revalidatePath(`/recruiter/orgs/${parsed.data.organizationId}`);
  return { status: "ok", message: "Invitation revoked." };
}
