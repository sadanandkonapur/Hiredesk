import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getUser: vi.fn(),
  revalidatePath: vi.fn(),
  recordAuditEvent: vi.fn(),
  saveEvidence: vi.fn(),
  deleteEvidence: vi.fn(),
}));

vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock("@/lib/supabase/server", () => ({
  createServerSupabaseClient: async () => ({
    auth: { getUser: mocks.getUser },
  }),
}));
vi.mock("@/services/audit", () => ({ recordAuditEvent: mocks.recordAuditEvent }));
vi.mock("@/services/evidence", () => ({
  saveEvidence: mocks.saveEvidence,
  deleteEvidence: mocks.deleteEvidence,
}));

import { deleteEvidenceAction, saveEvidenceAction } from "@/features/evidence/actions";

const USER = { id: "11111111-1111-4111-8111-111111111111" };
const EVIDENCE_ID = "55555555-5555-4555-8555-555555555555";

describe("evidence server actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getUser.mockResolvedValue({ data: { user: USER } });
  });

  it("refuses unauthenticated callers", async () => {
    mocks.getUser.mockResolvedValue({ data: { user: null } });
    const res = await saveEvidenceAction({
      title: "Demo",
      description: "",
      evidenceType: "live_demo",
      url: "https://example.com",
      occurredOn: "",
      visibility: "private",
      skillIds: [],
    });
    expect(res.status).toBe("error");
    expect(mocks.saveEvidence).not.toHaveBeenCalled();
  });

  it("strips any attempted verification_status from client input and saves cleanly", async () => {
    mocks.saveEvidence.mockResolvedValue({ ok: true, data: { id: EVIDENCE_ID } });
    const res = await saveEvidenceAction({
      title: "Demo",
      description: "Live app",
      evidenceType: "live_demo",
      url: "https://example.com",
      occurredOn: "2026-12-01",
      visibility: "public",
      skillIds: [],
      verification_status: "verified",
    });
    expect(res.status).toBe("ok");
    const callArg = mocks.saveEvidence.mock.calls[0]?.[2];
    expect(callArg).not.toHaveProperty("verification_status");
    expect(callArg).not.toHaveProperty("verified_by");
    expect(mocks.recordAuditEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        action: "evidence.saved",
        entityType: "evidence",
        entityId: EVIDENCE_ID,
      }),
    );
  });

  it("deletes an owned evidence entry", async () => {
    mocks.deleteEvidence.mockResolvedValue({ ok: true, data: undefined });
    const res = await deleteEvidenceAction(EVIDENCE_ID);
    expect(res.status).toBe("ok");
    expect(mocks.deleteEvidence).toHaveBeenCalledWith(expect.anything(), USER.id, EVIDENCE_ID);
  });
});
