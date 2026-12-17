/**
 * Pure access rules. No I/O, so every branch is unit tested.
 * Server layouts gather the account state and call these functions. Components never decide access.
 */

export type AccessArea = "individual" | "recruiter" | "admin";

export type PlatformRole = "member" | "platform_admin";
export type PrimaryRole = "individual" | "recruiter";

export type ProfileState = {
  platformRole: PlatformRole;
  primaryRole: PrimaryRole;
  onboarded: boolean;
};

export type AccountState = {
  signedIn: boolean;
  emailVerified: boolean;
  /** null when the profile row is missing. That is an error state, not a signed-out state. */
  profile: ProfileState | null;
};

export type AccessDenialReason =
  | "signed_out"
  | "email_unverified"
  | "profile_missing"
  | "not_onboarded"
  | "wrong_role"
  | "not_platform_admin";

export type AccessDecision = { allowed: true } | { allowed: false; reason: AccessDenialReason };

const ALLOW: AccessDecision = { allowed: true };

function deny(reason: AccessDenialReason): AccessDecision {
  return { allowed: false, reason };
}

/**
 * Individual workspace: signed in, email verified, profile present, onboarded.
 * Recruiter workspace: the same, plus primary role recruiter. Organization checks come in Phase 6.
 * Admin: signed in, email verified, profile present, platform_admin. Onboarding is not required.
 */
export function decideAccess(area: AccessArea, state: AccountState): AccessDecision {
  if (!state.signedIn) return deny("signed_out");
  if (!state.emailVerified) return deny("email_unverified");
  if (!state.profile) return deny("profile_missing");

  if (area === "admin") {
    return state.profile.platformRole === "platform_admin" ? ALLOW : deny("not_platform_admin");
  }

  if (!state.profile.onboarded) return deny("not_onboarded");

  if (area === "recruiter") {
    return state.profile.primaryRole === "recruiter" ? ALLOW : deny("wrong_role");
  }

  return ALLOW;
}

/** Where a denied visitor should go. `profile_missing` has no redirect: it shows an error state. */
export function redirectForDenial(reason: AccessDenialReason): string | null {
  switch (reason) {
    case "signed_out":
      return "/login";
    case "email_unverified":
      return "/verify-email";
    case "not_onboarded":
      return "/onboarding";
    case "wrong_role":
    case "not_platform_admin":
      return "/dashboard";
    case "profile_missing":
      return null;
  }
}

/** Where a signed-in, verified user lands after sign-in or onboarding. */
export function destinationForProfile(profile: ProfileState): string {
  if (!profile.onboarded) return "/onboarding";
  return profile.primaryRole === "recruiter" ? "/recruiter" : "/dashboard";
}
