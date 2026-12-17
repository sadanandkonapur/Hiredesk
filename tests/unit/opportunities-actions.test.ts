import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getUser: vi.fn(),
  revalidatePath: vi.fn(),
  recordAuditEvent: vi.fn(),
  toggleSavedOpportunity: vi.fn(),
  submitApplication: vi.fn(),
  withdrawApplication: vi.fn(),
  markNotificationRead: vi.fn(),
}));

vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock("@/lib/supabase/server", () => ({
  createServerSupabaseClient: async () => ({
    auth: { getUser: mocks.getUser },
  }),
}));
vi.mock("@/services/audit", () => ({ recordAuditEvent: mocks.recordAuditEvent }));
vi.mock("@/services/opportunities", () => ({
  toggleSavedOpportunity: mocks.toggleSavedOpportunity,
}));
vi.mock("@/services/applications", () => ({
  submitApplication: mocks.submitApplication,
  withdrawApplication: mocks.withdrawApplication,
  markNotificationRead: mocks.markNotificationRead,
}));

import {
  applyToOpportunityAction,
  markNotificationReadAction,
  toggleSaveOpportunityAction,
  withdrawApplicationAction,
} from "@/features/opportunities/actions";

const USER = { id: "11111111-1111-4111-8111-111111111111" };
const OPP_ID = "a0000000-0000-4000-8000-000000000001";
const APP_ID = "66666666-6666-4666-8666-666666666666";

describe("opportunity and application actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getUser.mockResolvedValue({ data: { user: USER } });
  });

  it("handles idempotent application submission", async () => {
    mocks.submitApplication.mockResolvedValue({
      ok: true,
      id: APP_ID,
      alreadySubmitted: true,
    });
    const res = await applyToOpportunityAction({
      opportunityId: OPP_ID,
      resumeId: "",
      coverNote: "",
    });
    expect(res.status).toBe("ok");
    expect(res.message).toMatch(/already applied/i);
  });

  it("rejects applying to a closed or draft opportunity", async () => {
    mocks.submitApplication.mockResolvedValue({ ok: false, kind: "not_published" });
    const res = await applyToOpportunityAction({
      opportunityId: OPP_ID,
      resumeId: "",
      coverNote: "",
    });
    expect(res.status).toBe("error");
    expect(res.message).toMatch(/no longer accepting/i);
  });

  it("withdraws an application and marks notifications read", async () => {
    mocks.withdrawApplication.mockResolvedValue({ ok: true });
    expect((await withdrawApplicationAction(APP_ID)).status).toBe("ok");

    mocks.markNotificationRead.mockResolvedValue(true);
    expect((await markNotificationReadAction(APP_ID)).status).toBe("ok");

    mocks.toggleSavedOpportunity.mockResolvedValue({ ok: true, saved: true });
    expect((await toggleSaveOpportunityAction(OPP_ID)).status).toBe("ok");
  });
});
