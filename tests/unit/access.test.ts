import { describe, expect, it } from "vitest";
import {
  decideAccess,
  destinationForProfile,
  redirectForDenial,
  type AccountState,
  type ProfileState,
} from "@/lib/permissions/access";

const individual: ProfileState = { platformRole: "member", primaryRole: "individual", onboarded: true };
const recruiter: ProfileState = { platformRole: "member", primaryRole: "recruiter", onboarded: true };
const admin: ProfileState = { platformRole: "platform_admin", primaryRole: "individual", onboarded: true };
const newUser: ProfileState = { platformRole: "member", primaryRole: "individual", onboarded: false };

function account(overrides: Partial<AccountState>): AccountState {
  return { signedIn: true, emailVerified: true, profile: individual, ...overrides };
}

describe("decideAccess: signed-out and unverified visitors", () => {
  it.each(["individual", "recruiter", "admin"] as const)("%s: signed-out visitors are denied", (area) => {
    expect(decideAccess(area, account({ signedIn: false, profile: null }))).toEqual({
      allowed: false,
      reason: "signed_out",
    });
  });

  it.each(["individual", "recruiter", "admin"] as const)("%s: unverified email is denied, even for an admin", (area) => {
    expect(decideAccess(area, account({ emailVerified: false, profile: admin }))).toEqual({
      allowed: false,
      reason: "email_unverified",
    });
  });

  it.each(["individual", "recruiter", "admin"] as const)("%s: a missing profile is an error state, not a sign-out", (area) => {
    expect(decideAccess(area, account({ profile: null }))).toEqual({
      allowed: false,
      reason: "profile_missing",
    });
  });
});

describe("decideAccess: individual workspace", () => {
  it("allows an onboarded individual", () => {
    expect(decideAccess("individual", account({ profile: individual }))).toEqual({ allowed: true });
  });

  it("allows a recruiter who is onboarded (organization checks come in Phase 6)", () => {
    expect(decideAccess("individual", account({ profile: recruiter }))).toEqual({ allowed: true });
  });

  it("denies a user who has not completed onboarding", () => {
    expect(decideAccess("individual", account({ profile: newUser }))).toEqual({
      allowed: false,
      reason: "not_onboarded",
    });
  });
});

describe("decideAccess: recruiter workspace", () => {
  it("allows an onboarded recruiter", () => {
    expect(decideAccess("recruiter", account({ profile: recruiter }))).toEqual({ allowed: true });
  });

  it("denies an individual", () => {
    expect(decideAccess("recruiter", account({ profile: individual }))).toEqual({
      allowed: false,
      reason: "wrong_role",
    });
  });

  it("denies a recruiter who has not completed onboarding", () => {
    expect(decideAccess("recruiter", account({ profile: { ...recruiter, onboarded: false } }))).toEqual({
      allowed: false,
      reason: "not_onboarded",
    });
  });
});

describe("decideAccess: admin area", () => {
  it("allows a platform admin", () => {
    expect(decideAccess("admin", account({ profile: admin }))).toEqual({ allowed: true });
  });

  it("denies an individual user", () => {
    expect(decideAccess("admin", account({ profile: individual }))).toEqual({
      allowed: false,
      reason: "not_platform_admin",
    });
  });

  it("does not require onboarding for the admin area", () => {
    expect(decideAccess("admin", account({ profile: { ...admin, onboarded: false } }))).toEqual({ allowed: true });
  });
});

describe("redirectForDenial", () => {
  it("sends each denial to the right place", () => {
    expect(redirectForDenial("signed_out")).toBe("/login");
    expect(redirectForDenial("email_unverified")).toBe("/verify-email");
    expect(redirectForDenial("not_onboarded")).toBe("/onboarding");
    expect(redirectForDenial("wrong_role")).toBe("/dashboard");
    expect(redirectForDenial("not_platform_admin")).toBe("/dashboard");
  });

  it("returns no redirect for a missing profile, so the page can show an error", () => {
    expect(redirectForDenial("profile_missing")).toBeNull();
  });
});

describe("destinationForProfile", () => {
  it("sends a non-onboarded user to onboarding first", () => {
    expect(destinationForProfile(newUser)).toBe("/onboarding");
  });

  it("sends an onboarded recruiter to the recruiter area", () => {
    expect(destinationForProfile(recruiter)).toBe("/recruiter");
  });

  it("sends an onboarded individual to the dashboard", () => {
    expect(destinationForProfile(individual)).toBe("/dashboard");
  });
});
