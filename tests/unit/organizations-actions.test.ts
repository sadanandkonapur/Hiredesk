import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getUser: vi.fn(),
  revalidatePath: vi.fn(),
  recordAuditEvent: vi.fn(),
  createOrganization: vi.fn(),
  createInvitation: vi.fn(),
  acceptInvitation: vi.fn(),
}));

vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock("@/lib/supabase/server", () => ({
  createServerSupabaseClient: async () => ({
    auth: { getUser: mocks.getUser },
  }),
}));
vi.mock("@/services/audit", () => ({ recordAuditEvent: mocks.recordAuditEvent }));
vi.mock("@/services/organizations", () => ({
  createOrganization: mocks.createOrganization,
  createInvitation: mocks.createInvitation,
  acceptInvitation: mocks.acceptInvitation,
}));

import {
  acceptInvitationAction,
  createOrganizationAction,
  inviteMemberAction,
} from "@/features/organizations/actions";

const USER = {
  id: "11111111-1111-4111-8111-111111111111",
  email: "owner@acme.example",
  email_confirmed_at: "2026-12-10T00:00:00Z",
};
const ORG_ID = "77777777-7777-4777-8777-777777777777";

describe("organization server actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getUser.mockResolvedValue({ data: { user: USER } });
  });

  it("creates an organization and records an audit event", async () => {
    mocks.createOrganization.mockResolvedValue({ ok: true, id: ORG_ID });
    const res = await createOrganizationAction({
      name: "Acme Labs",
      slug: "acme-labs",
      website: "https://acme.example",
      description: "Engineering team",
    });
    expect(res.status).toBe("ok");
    expect(mocks.recordAuditEvent).toHaveBeenCalledWith(
      expect.objectContaining({ action: "organization.created", entityId: ORG_ID }),
    );
  });

  it("issues a one-time invite token and does not log the email or token in audit metadata", async () => {
    mocks.createInvitation.mockResolvedValue({
      ok: true,
      id: "88888888-8888-4888-8888-888888888888",
      rawToken: "a".repeat(64),
    });
    const res = await inviteMemberAction({
      organizationId: ORG_ID,
      email: "teammate@acme.example",
      role: "recruiter",
    });
    expect(res.status).toBe("ok");
    expect(mocks.recordAuditEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        action: "organization.invitation_created",
        metadata: { role: "recruiter" },
      }),
    );
  });

  it("rejects accepting an invitation when email does not match", async () => {
    mocks.acceptInvitation.mockResolvedValue({ ok: false, kind: "email_mismatch" });
    const res = await acceptInvitationAction({ token: "b".repeat(64) });
    expect(res.status).toBe("error");
    expect(res.message).toMatch(/different email/i);
  });
});
