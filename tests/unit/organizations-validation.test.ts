import { describe, expect, it } from "vitest";
import {
  canManageMembers,
  createOrganizationSchema,
  inviteMemberSchema,
} from "@/lib/validations/organizations";

describe("organization and membership validation", () => {
  it("validates organization creation fields and slug format", () => {
    expect(
      createOrganizationSchema.safeParse({
        name: "Acme Labs",
        slug: "acme-labs",
        website: "https://acmelabs.example",
        description: "Hiring engineers.",
      }).success,
    ).toBe(true);

    expect(
      createOrganizationSchema.safeParse({
        name: "Acme",
        slug: "-bad-slug",
        website: "",
        description: "",
      }).success,
    ).toBe(false);
  });

  it("checks member management permissions by role", () => {
    expect(canManageMembers("owner")).toBe(true);
    expect(canManageMembers("admin")).toBe(true);
    expect(canManageMembers("recruiter")).toBe(false);
    expect(canManageMembers("viewer")).toBe(false);
  });

  it("rejects inviting someone directly as owner", () => {
    expect(
      inviteMemberSchema.safeParse({
        organizationId: "11111111-1111-4111-8111-111111111111",
        email: "a@company.com",
        role: "owner",
      }).success,
    ).toBe(false);
  });
});
