import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getUser: vi.fn(),
  signOut: vi.fn(),
  revalidatePath: vi.fn(),
  redirect: vi.fn(),
  recordAuditEvent: vi.fn(),
  savePrivacySettings: vi.fn(),
  withdrawConsent: vi.fn(),
  deleteUserAccount: vi.fn(),
}));

vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    mocks.redirect(url);
    throw new Error(`NEXT_REDIRECT:${url}`);
  },
}));
vi.mock("@/lib/supabase/server", () => ({
  createServerSupabaseClient: async () => ({
    auth: { getUser: mocks.getUser, signOut: mocks.signOut },
  }),
}));
vi.mock("@/services/audit", () => ({ recordAuditEvent: mocks.recordAuditEvent }));
vi.mock("@/services/privacy", () => ({
  savePrivacySettings: mocks.savePrivacySettings,
  withdrawConsent: mocks.withdrawConsent,
  deleteUserAccount: mocks.deleteUserAccount,
}));

import {
  deleteAccountAction,
  savePrivacySettingsAction,
  withdrawConsentAction,
} from "@/features/privacy/actions";

const USER = { id: "11111111-1111-4111-8111-111111111111" };

describe("privacy, consent, and account deletion actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getUser.mockResolvedValue({ data: { user: USER } });
  });

  it("saves privacy settings and writes an audit event", async () => {
    mocks.savePrivacySettings.mockResolvedValue(true);
    const res = await savePrivacySettingsAction({
      publicProfile: false,
      discoverableForRecruiters: true,
      discoverableForCollaborators: false,
    });
    expect(res.status).toBe("ok");
    expect(mocks.recordAuditEvent).toHaveBeenCalledWith(
      expect.objectContaining({ action: "privacy.settings_updated" }),
    );
  });

  it("withdraws consent", async () => {
    mocks.withdrawConsent.mockResolvedValue(true);
    const res = await withdrawConsentAction({ consentType: "terms_and_privacy" });
    expect(res.status).toBe("ok");
    expect(mocks.withdrawConsent).toHaveBeenCalledWith(expect.anything(), USER.id, "terms_and_privacy");
  });

  it("refuses account deletion without exact DELETE confirmation", async () => {
    const res = await deleteAccountAction({ confirmation: "delete" });
    expect(res.status).toBe("error");
    expect(mocks.deleteUserAccount).not.toHaveBeenCalled();
  });

  it("deletes account, signs out, and redirects on DELETE confirmation", async () => {
    mocks.deleteUserAccount.mockResolvedValue(true);
    await expect(deleteAccountAction({ confirmation: "DELETE" })).rejects.toThrow(
      "NEXT_REDIRECT:/",
    );
    expect(mocks.deleteUserAccount).toHaveBeenCalledWith(expect.anything(), USER.id);
    expect(mocks.signOut).toHaveBeenCalledTimes(1);
  });
});
