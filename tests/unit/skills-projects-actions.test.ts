import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getUser: vi.fn(),
  revalidatePath: vi.fn(),
  recordAuditEvent: vi.fn(),
  addCatalogSkill: vi.fn(),
  addCustomSkill: vi.fn(),
  updateCandidateSkillProficiency: vi.fn(),
  deleteCandidateSkill: vi.fn(),
  addSoftSkill: vi.fn(),
  deleteSoftSkill: vi.fn(),
  saveProject: vi.fn(),
  deleteProject: vi.fn(),
}));

vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock("@/lib/supabase/server", () => ({
  createServerSupabaseClient: async () => ({
    auth: { getUser: mocks.getUser },
  }),
}));
vi.mock("@/services/audit", () => ({ recordAuditEvent: mocks.recordAuditEvent }));
vi.mock("@/services/skills-projects", () => ({
  addCatalogSkill: mocks.addCatalogSkill,
  addCustomSkill: mocks.addCustomSkill,
  updateCandidateSkillProficiency: mocks.updateCandidateSkillProficiency,
  deleteCandidateSkill: mocks.deleteCandidateSkill,
  addSoftSkill: mocks.addSoftSkill,
  deleteSoftSkill: mocks.deleteSoftSkill,
  saveProject: mocks.saveProject,
  deleteProject: mocks.deleteProject,
}));

import {
  addCatalogSkillAction,
  addCustomSkillAction,
  addSoftSkillAction,
  deleteProjectAction,
  saveProjectAction,
} from "@/features/profile/skills-projects-actions";

const USER = { id: "11111111-1111-4111-8111-111111111111" };
const SKILL_ID = "22222222-2222-4222-8222-222222222222";
const ENTRY_ID = "33333333-3333-4333-8333-333333333333";

describe("skills and projects server actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getUser.mockResolvedValue({ data: { user: USER } });
  });

  it("refuses unauthenticated callers", async () => {
    mocks.getUser.mockResolvedValue({ data: { user: null } });
    const res = await addSoftSkillAction({ name: "Mentoring" });
    expect(res.status).toBe("error");
    expect(mocks.addSoftSkill).not.toHaveBeenCalled();
  });

  it("adds a catalog skill and records an audit event", async () => {
    mocks.addCatalogSkill.mockResolvedValue({ ok: true, data: { id: ENTRY_ID } });
    const res = await addCatalogSkillAction({ skillId: SKILL_ID, proficiency: "intermediate" });
    expect(res.status).toBe("ok");
    expect(mocks.recordAuditEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        actorId: USER.id,
        action: "candidate_skill.added",
        metadata: { kind: "catalog" },
      }),
    );
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/skills");
  });

  it("returns a clear message on duplicate custom skill", async () => {
    mocks.addCustomSkill.mockResolvedValue({ ok: false, kind: "duplicate" });
    const res = await addCustomSkillAction({ customName: "Embedded C", proficiency: "" });
    expect(res.status).toBe("error");
    expect(res.message).toMatch(/already/i);
  });

  it("saves a project with parsed technologies and records audit metadata without personal text", async () => {
    mocks.saveProject.mockResolvedValue({ ok: true, data: { id: ENTRY_ID } });
    const res = await saveProjectAction({
      title: "HireDesk",
      role: "Engineer",
      description: "Built workspace",
      startDate: "2026-01-01",
      endDate: "",
      technologiesText: "Next.js, PostgreSQL",
      links: [{ label: "Repo", url: "https://github.com/example/hiredesk" }],
      visibility: "public",
    });
    expect(res.status).toBe("ok");
    expect(mocks.saveProject).toHaveBeenCalledWith(
      expect.anything(),
      USER.id,
      expect.objectContaining({
        title: "HireDesk",
        technologies: ["Next.js", "PostgreSQL"],
        visibility: "public",
      }),
    );
    expect(mocks.recordAuditEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        action: "project.saved",
        metadata: { visibility: "public" },
      }),
    );
  });

  it("rejects deleting a project with a non-uuid id", async () => {
    const res = await deleteProjectAction("not-a-uuid");
    expect(res.status).toBe("error");
    expect(mocks.deleteProject).not.toHaveBeenCalled();
  });
});
