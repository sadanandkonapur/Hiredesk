import "server-only";
import { createHash, randomBytes } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import type { InvitableOrgRole, OrgRole } from "@/lib/validations/organizations";

export interface OrganizationMembershipRow {
  organization_id: string;
  role: OrgRole;
  organization: {
    id: string;
    name: string;
    slug: string;
    website: string | null;
    description: string | null;
    verification_status: "unverified" | "verified";
  };
}

function logFailure(event: string, error: { code?: string; name?: string } | null) {
  console.error(JSON.stringify({ event, code: error?.code ?? error?.name ?? "unknown" }));
}

export function hashInvitationToken(rawToken: string): string {
  return createHash("sha256").update(rawToken).digest("hex");
}

interface RawMembership {
  organization_id: string;
  role: OrgRole;
  organizations:
    | OrganizationMembershipRow["organization"]
    | OrganizationMembershipRow["organization"][]
    | null;
}

export async function loadMyOrganizations(
  supabase: SupabaseClient,
  userId: string,
): Promise<OrganizationMembershipRow[] | null> {
  const { data, error } = await supabase
    .from("organization_members")
    .select(
      "organization_id, role, organizations ( id, name, slug, website, description, verification_status )",
    )
    .eq("user_id", userId)
    .eq("status", "active")
    .order("joined_at", { ascending: false });

  if (error) {
    logFailure("organizations.load_failed", error);
    return null;
  }

  const rows: OrganizationMembershipRow[] = [];
  for (const raw of (data ?? []) as RawMembership[]) {
    const org = Array.isArray(raw.organizations) ? raw.organizations[0] : raw.organizations;
    if (org) {
      rows.push({
        organization_id: raw.organization_id,
        role: raw.role,
        organization: org,
      });
    }
  }
  return rows;
}

export async function createOrganization(
  supabase: SupabaseClient,
  userId: string,
  input: { name: string; slug: string; website: string | null; description: string | null },
): Promise<{ ok: true; id: string } | { ok: false; kind: "duplicate" | "error" }> {
  const { data: org, error: orgErr } = await supabase
    .from("organizations")
    .insert({
      name: input.name,
      slug: input.slug,
      website: input.website,
      description: input.description,
      verification_status: "unverified",
      created_by: userId,
    })
    .select("id")
    .single();

  if (orgErr) {
    if (orgErr.code === "23505") return { ok: false, kind: "duplicate" };
    logFailure("organizations.insert_failed", orgErr);
    return { ok: false, kind: "error" };
  }

  const { error: memErr } = await supabase.from("organization_members").insert({
    organization_id: org.id,
    user_id: userId,
    role: "owner",
    status: "active",
  });

  if (memErr) {
    logFailure("organizations.owner_insert_failed", memErr);
    return { ok: false, kind: "error" };
  }

  return { ok: true, id: org.id as string };
}

export async function createInvitation(
  supabase: SupabaseClient,
  userId: string,
  input: { organizationId: string; email: string; role: InvitableOrgRole },
): Promise<{ ok: true; id: string; rawToken: string } | { ok: false; kind: "forbidden" | "error" }> {
  const rawToken = randomBytes(32).toString("hex");
  const tokenHash = hashInvitationToken(rawToken);
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

  const { data, error } = await supabase
    .from("organization_invitations")
    .insert({
      organization_id: input.organizationId,
      email: input.email.toLowerCase(),
      role: input.role,
      token_hash: tokenHash,
      expires_at: expiresAt,
      invited_by: userId,
    })
    .select("id")
    .single();

  if (error) {
    if (error.code === "42501") return { ok: false, kind: "forbidden" };
    logFailure("organizations.invite_failed", error);
    return { ok: false, kind: "error" };
  }

  return { ok: true, id: data.id as string, rawToken };
}

/**
 * Accepts a single-use, unexpired invitation whose email matches the signed-in
 * user's verified email address.
 */
export async function acceptInvitation(
  userId: string,
  verifiedEmail: string,
  rawToken: string,
): Promise<
  | { ok: true; organizationId: string }
  | { ok: false; kind: "invalid" | "email_mismatch" | "error" }
> {
  const admin = createAdminSupabaseClient();
  const tokenHash = hashInvitationToken(rawToken);

  const { data: invite, error: findErr } = await admin
    .from("organization_invitations")
    .select("id, organization_id, email, role, expires_at, accepted_at, revoked_at")
    .eq("token_hash", tokenHash)
    .maybeSingle();

  if (findErr || !invite || invite.accepted_at || invite.revoked_at) {
    return { ok: false, kind: "invalid" };
  }
  if (new Date(invite.expires_at).getTime() <= Date.now()) {
    return { ok: false, kind: "invalid" };
  }
  if (invite.email.toLowerCase() !== verifiedEmail.toLowerCase()) {
    return { ok: false, kind: "email_mismatch" };
  }

  const { error: memErr } = await admin.from("organization_members").upsert(
    {
      organization_id: invite.organization_id,
      user_id: userId,
      role: invite.role,
      status: "active",
    },
    { onConflict: "organization_id,user_id" },
  );
  if (memErr) {
    logFailure("organizations.accept_member_failed", memErr);
    return { ok: false, kind: "error" };
  }

  await admin
    .from("organization_invitations")
    .update({ accepted_at: new Date().toISOString() })
    .eq("id", invite.id);

  return { ok: true, organizationId: invite.organization_id as string };
}

export interface OrgMemberListRow {
  id: string;
  user_id: string;
  role: OrgRole;
  status: string;
  joined_at: string;
}

export interface OrgInvitationListRow {
  id: string;
  email: string;
  role: InvitableOrgRole;
  expires_at: string;
  accepted_at: string | null;
  revoked_at: string | null;
  created_at: string;
}

export async function loadActorOrgRole(
  supabase: SupabaseClient,
  organizationId: string,
  userId: string,
): Promise<OrgRole | null> {
  const { data } = await supabase
    .from("organization_members")
    .select("role")
    .eq("organization_id", organizationId)
    .eq("user_id", userId)
    .eq("status", "active")
    .maybeSingle();
  return (data?.role as OrgRole | undefined) ?? null;
}

export async function loadOrganizationMembers(
  supabase: SupabaseClient,
  organizationId: string,
): Promise<OrgMemberListRow[] | null> {
  const { data, error } = await supabase
    .from("organization_members")
    .select("id, user_id, role, status, joined_at")
    .eq("organization_id", organizationId)
    .eq("status", "active")
    .order("joined_at", { ascending: true });
  if (error) {
    logFailure("organizations.members_load_failed", error);
    return null;
  }
  return (data ?? []) as OrgMemberListRow[];
}

export async function loadOrganizationInvitations(
  supabase: SupabaseClient,
  organizationId: string,
): Promise<OrgInvitationListRow[] | null> {
  const { data, error } = await supabase
    .from("organization_invitations")
    .select("id, email, role, expires_at, accepted_at, revoked_at, created_at")
    .eq("organization_id", organizationId)
    .order("created_at", { ascending: false });
  if (error) {
    logFailure("organizations.invitations_load_failed", error);
    return null;
  }
  return (data ?? []) as OrgInvitationListRow[];
}

export async function updateOrganizationProfile(
  supabase: SupabaseClient,
  organizationId: string,
  input: { name: string; website: string | null; description: string | null },
): Promise<boolean> {
  const { error } = await supabase
    .from("organizations")
    .update(input)
    .eq("id", organizationId);
  if (error) {
    logFailure("organizations.update_failed", error);
    return false;
  }
  return true;
}

export async function updateMemberRole(
  supabase: SupabaseClient,
  organizationId: string,
  memberId: string,
  role: OrgRole,
): Promise<boolean> {
  const { error } = await supabase
    .from("organization_members")
    .update({ role })
    .eq("id", memberId)
    .eq("organization_id", organizationId);
  if (error) {
    logFailure("organizations.member_role_update_failed", error);
    return false;
  }
  return true;
}

export async function removeMember(
  supabase: SupabaseClient,
  organizationId: string,
  memberId: string,
): Promise<boolean> {
  const { error } = await supabase
    .from("organization_members")
    .delete()
    .eq("id", memberId)
    .eq("organization_id", organizationId);
  if (error) {
    logFailure("organizations.member_remove_failed", error);
    return false;
  }
  return true;
}

export async function revokeInvitation(
  supabase: SupabaseClient,
  organizationId: string,
  invitationId: string,
): Promise<boolean> {
  const { error } = await supabase
    .from("organization_invitations")
    .update({ revoked_at: new Date().toISOString() })
    .eq("id", invitationId)
    .eq("organization_id", organizationId)
    .is("accepted_at", null)
    .is("revoked_at", null);
  if (error) {
    logFailure("organizations.invite_revoke_failed", error);
    return false;
  }
  return true;
}
