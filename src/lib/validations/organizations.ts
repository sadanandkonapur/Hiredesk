import { z } from "zod";

export const ORG_ROLES = ["owner", "admin", "recruiter", "viewer"] as const;
export type OrgRole = (typeof ORG_ROLES)[number];

export const INVITABLE_ORG_ROLES = ["admin", "recruiter", "viewer"] as const;
export type InvitableOrgRole = (typeof INVITABLE_ORG_ROLES)[number];

export const ORG_SLUG_REGEX = /^[a-z0-9](?:[a-z0-9-]{1,58}[a-z0-9])$/;

export function canManageMembers(role: OrgRole): boolean {
  return role === "owner" || role === "admin";
}

export function canEditOrgProfile(role: OrgRole): boolean {
  return role === "owner" || role === "admin";
}

export function canRevokeInvitation(role: OrgRole): boolean {
  return role === "owner" || role === "admin";
}

export function canChangeMemberRole(
  actorRole: OrgRole,
  targetCurrentRole: OrgRole,
  nextRole: OrgRole,
): boolean {
  if (actorRole === "viewer" || actorRole === "recruiter") return false;
  if (targetCurrentRole === "owner") return false;
  if (actorRole === "admin") {
    return nextRole !== "owner" && targetCurrentRole !== "admin";
  }
  // owner can promote/demote any non-owner member (including transferring/adding owner)
  return true;
}

export function canRemoveMember(actorRole: OrgRole, targetRole: OrgRole): boolean {
  if (actorRole === "viewer" || actorRole === "recruiter") return false;
  if (targetRole === "owner") return false;
  if (actorRole === "admin" && targetRole === "admin") return false;
  return true;
}

function isOptionalHttpUrl(raw: string): boolean {
  if (!raw) return true;
  try {
    const parsed = new URL(raw);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export const createOrganizationSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Enter an organization name (at least 2 characters).")
    .max(140, "Keep the name under 140 characters."),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .refine(
      (v) => ORG_SLUG_REGEX.test(v),
      "Use 3–60 lowercase letters, numbers, or hyphens (no leading/trailing hyphen).",
    ),
  website: z
    .string()
    .trim()
    .max(200, "Keep the website URL under 200 characters.")
    .refine(isOptionalHttpUrl, "Enter a valid http:// or https:// URL."),
  description: z
    .string()
    .trim()
    .max(2000, "Keep the description under 2000 characters."),
});

export const inviteMemberSchema = z.object({
  organizationId: z.uuid({ error: "Select an organization." }),
  email: z.email({ error: "Enter a valid email address." }),
  role: z.enum(INVITABLE_ORG_ROLES, { error: "Select a valid role." }),
});

export const acceptInvitationSchema = z.object({
  token: z
    .string()
    .trim()
    .min(32, "Enter a valid invitation token.")
    .max(128, "Enter a valid invitation token."),
});

export const updateOrganizationProfileSchema = z.object({
  organizationId: z.uuid({ error: "Invalid organization." }),
  name: z
    .string()
    .trim()
    .min(2, "Enter an organization name (at least 2 characters).")
    .max(140, "Keep the name under 140 characters."),
  website: z
    .string()
    .trim()
    .max(200, "Keep the website URL under 200 characters.")
    .refine(isOptionalHttpUrl, "Enter a valid http:// or https:// URL."),
  description: z
    .string()
    .trim()
    .max(2000, "Keep the description under 2000 characters."),
});

export const changeMemberRoleSchema = z.object({
  organizationId: z.uuid({ error: "Invalid organization." }),
  memberId: z.uuid({ error: "Invalid member." }),
  role: z.enum(ORG_ROLES, { error: "Select a valid role." }),
});

export const removeMemberSchema = z.object({
  organizationId: z.uuid({ error: "Invalid organization." }),
  memberId: z.uuid({ error: "Invalid member." }),
});

export const revokeInvitationSchema = z.object({
  organizationId: z.uuid({ error: "Invalid organization." }),
  invitationId: z.uuid({ error: "Invalid invitation." }),
});
