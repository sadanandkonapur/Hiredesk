import { describe, expect, it } from "vitest";
import {
  canChangeMemberRole,
  canEditOrgProfile,
  canRemoveMember,
  canRevokeInvitation,
  ORG_ROLES,
} from "@/lib/validations/organizations";

describe("organization role permission matrix", () => {
  it("grants profile edit and invitation revocation only to owner and admin", () => {
    expect(canEditOrgProfile("owner")).toBe(true);
    expect(canEditOrgProfile("admin")).toBe(true);
    expect(canEditOrgProfile("recruiter")).toBe(false);
    expect(canEditOrgProfile("viewer")).toBe(false);

    expect(canRevokeInvitation("owner")).toBe(true);
    expect(canRevokeInvitation("admin")).toBe(true);
    expect(canRevokeInvitation("recruiter")).toBe(false);
    expect(canRevokeInvitation("viewer")).toBe(false);
  });

  it("enforces role-change rules across every role pair", () => {
    // Nobody can demote an owner directly without transfer
    for (const actor of ORG_ROLES) {
      expect(canChangeMemberRole(actor, "owner", "admin")).toBe(false);
    }
    // Admin can manage recruiters/viewers, cannot promote to owner or demote another admin
    expect(canChangeMemberRole("admin", "recruiter", "viewer")).toBe(true);
    expect(canChangeMemberRole("admin", "recruiter", "owner")).toBe(false);
    expect(canChangeMemberRole("admin", "admin", "recruiter")).toBe(false);
    // Owner can change any non-owner role
    expect(canChangeMemberRole("owner", "admin", "recruiter")).toBe(true);
    expect(canChangeMemberRole("owner", "admin", "owner")).toBe(true);
    // Recruiter and viewer cannot change roles
    expect(canChangeMemberRole("recruiter", "viewer", "recruiter")).toBe(false);
    expect(canChangeMemberRole("viewer", "recruiter", "viewer")).toBe(false);
  });

  it("enforces member removal rules across every role pair", () => {
    for (const actor of ORG_ROLES) {
      expect(canRemoveMember(actor, "owner")).toBe(false);
    }
    expect(canRemoveMember("owner", "admin")).toBe(true);
    expect(canRemoveMember("admin", "admin")).toBe(false);
    expect(canRemoveMember("admin", "recruiter")).toBe(true);
    expect(canRemoveMember("recruiter", "viewer")).toBe(false);
    expect(canRemoveMember("viewer", "recruiter")).toBe(false);
  });
});
