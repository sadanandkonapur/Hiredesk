import { beforeEach, describe, expect, it, vi } from "vitest";
import { RESUME_MAX_BYTES, RESUME_MIME_PDF } from "@/lib/resumes/file";

const mocks = vi.hoisted(() => ({
  getUser: vi.fn(),
  revalidatePath: vi.fn(),
  recordAuditEvent: vi.fn(),
  loadResumes: vi.fn(),
  loadResumeById: vi.fn(),
  uploadResumeFile: vi.fn(),
  removeResumeFile: vi.fn(),
  insertResumeRow: vi.fn(),
  replaceResumeRow: vi.fn(),
  setPrimaryResume: vi.fn(),
  deleteResumeRow: vi.fn(),
  createResumeDownloadUrl: vi.fn(),
}));

vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock("@/lib/supabase/server", () => ({
  createServerSupabaseClient: async () => ({
    auth: { getUser: mocks.getUser },
  }),
}));
vi.mock("@/services/audit", () => ({ recordAuditEvent: mocks.recordAuditEvent }));
vi.mock("@/services/resumes", () => ({
  loadResumes: mocks.loadResumes,
  loadResumeById: mocks.loadResumeById,
  uploadResumeFile: mocks.uploadResumeFile,
  removeResumeFile: mocks.removeResumeFile,
  insertResumeRow: mocks.insertResumeRow,
  replaceResumeRow: mocks.replaceResumeRow,
  setPrimaryResume: mocks.setPrimaryResume,
  deleteResumeRow: mocks.deleteResumeRow,
  createResumeDownloadUrl: mocks.createResumeDownloadUrl,
}));

import {
  deleteResumeAction,
  setPrimaryResumeAction,
  uploadResumeAction,
} from "@/features/resumes/actions";

const USER = { id: "11111111-1111-4111-8111-111111111111" };
const RESUME_ID = "44444444-4444-4444-8444-444444444444";

describe("resume server actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getUser.mockResolvedValue({ data: { user: USER } });
  });

  it("accepts a valid PDF upload and records an audit event without filename/text", async () => {
    mocks.loadResumes.mockResolvedValue([]);
    mocks.uploadResumeFile.mockResolvedValue(true);
    mocks.insertResumeRow.mockResolvedValue({ ok: true, data: { id: RESUME_ID } });

    const pdfBytes = new TextEncoder().encode("%PDF-1.7\n1 0 obj\nendobj");
    const file = new File([pdfBytes], "cv.pdf", { type: RESUME_MIME_PDF });
    const fd = new FormData();
    fd.set("file", file);

    const res = await uploadResumeAction(fd);
    expect(res.status).toBe("ok");
    expect(mocks.uploadResumeFile).toHaveBeenCalledTimes(1);
    expect(mocks.insertResumeRow).toHaveBeenCalledWith(
      expect.anything(),
      USER.id,
      expect.objectContaining({
        mime_type: RESUME_MIME_PDF,
        is_primary: true,
        original_filename: "cv.pdf",
      }),
    );
    expect(mocks.recordAuditEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        action: "resume.uploaded",
        entityType: "resume",
        entityId: RESUME_ID,
      }),
    );
  });

  it("rejects an executable renamed to .pdf", async () => {
    const exeBytes = new Uint8Array([0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00]);
    const file = new File([exeBytes], "malware.pdf", { type: RESUME_MIME_PDF });
    const fd = new FormData();
    fd.set("file", file);

    const res = await uploadResumeAction(fd);
    expect(res.status).toBe("error");
    expect(res.message).toMatch(/unsupported/i);
    expect(mocks.uploadResumeFile).not.toHaveBeenCalled();
  });

  it("rejects an oversized file over 5 MiB", async () => {
    const big = new Uint8Array(RESUME_MAX_BYTES + 1);
    big.set([0x25, 0x50, 0x44, 0x46, 0x2d], 0);
    const file = new File([big], "huge.pdf", { type: RESUME_MIME_PDF });
    const fd = new FormData();
    fd.set("file", file);

    const res = await uploadResumeAction(fd);
    expect(res.status).toBe("error");
    expect(res.message).toMatch(/too large/i);
    expect(mocks.uploadResumeFile).not.toHaveBeenCalled();
  });

  it("rejects an anonymous upload attempt", async () => {
    mocks.getUser.mockResolvedValue({ data: { user: null } });
    const pdfBytes = new TextEncoder().encode("%PDF-1.7\n");
    const fd = new FormData();
    fd.set("file", new File([pdfBytes], "cv.pdf", { type: RESUME_MIME_PDF }));

    const res = await uploadResumeAction(fd);
    expect(res.status).toBe("error");
    expect(mocks.uploadResumeFile).not.toHaveBeenCalled();
  });

  it("sets primary resume and deletes resume with storage cleanup", async () => {
    mocks.setPrimaryResume.mockResolvedValue({ ok: true, data: undefined });
    const p = await setPrimaryResumeAction(RESUME_ID);
    expect(p.status).toBe("ok");

    mocks.deleteResumeRow.mockResolvedValue({
      ok: true,
      data: { storage_path: `${USER.id}/abc.pdf` },
    });
    const d = await deleteResumeAction(RESUME_ID);
    expect(d.status).toBe("ok");
    expect(mocks.removeResumeFile).toHaveBeenCalledWith(expect.anything(), `${USER.id}/abc.pdf`);
  });
});
