import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getUser: vi.fn(),
  revalidatePath: vi.fn(),
  recordAuditEvent: vi.fn(),
  savePortfolioSettings: vi.fn(),
}));

vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock("@/lib/supabase/server", () => ({
  createServerSupabaseClient: async () => ({
    auth: { getUser: mocks.getUser },
  }),
}));
vi.mock("@/services/audit", () => ({ recordAuditEvent: mocks.recordAuditEvent }));
vi.mock("@/services/portfolio", () => ({
  savePortfolioSettings: mocks.savePortfolioSettings,
}));

import { savePortfolioSettingsAction } from "@/features/portfolio/actions";

const USER = { id: "11111111-1111-4111-8111-111111111111" };

describe("portfolio server actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getUser.mockResolvedValue({ data: { user: USER } });
  });

  it("refuses unauthenticated callers", async () => {
    mocks.getUser.mockResolvedValue({ data: { user: null } });
    const res = await savePortfolioSettingsAction({
      handle: "priya-sharma",
      publicProfile: true,
      showAbout: true,
      showSkills: true,
      showProjects: true,
      showEvidence: true,
    });
    expect(res.status).toBe("error");
    expect(mocks.savePortfolioSettings).not.toHaveBeenCalled();
  });

  it("reports a duplicate handle error cleanly", async () => {
    mocks.savePortfolioSettings.mockResolvedValue({ ok: false, kind: "duplicate" });
    const res = await savePortfolioSettingsAction({
      handle: "priya-sharma",
      publicProfile: true,
      showAbout: true,
      showSkills: true,
      showProjects: true,
      showEvidence: true,
    });
    expect(res.status).toBe("error");
    expect(res).toMatchObject({ fieldErrors: { handle: expect.any(String) } });
  });

  it("saves settings and records audit metadata without personal text", async () => {
    mocks.savePortfolioSettings.mockResolvedValue({ ok: true });
    const res = await savePortfolioSettingsAction({
      handle: "priya-sharma",
      publicProfile: true,
      showAbout: true,
      showSkills: true,
      showProjects: true,
      showEvidence: true,
    });
    expect(res.status).toBe("ok");
    expect(mocks.recordAuditEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        action: "portfolio.settings_updated",
        metadata: { public_profile: true, has_handle: true },
      }),
    );
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/portfolio");
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/p/priya-sharma");
  });
});
