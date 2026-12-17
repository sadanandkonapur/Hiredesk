import { beforeEach, describe, expect, it, vi } from "vitest";

const USER_ID = "11111111-1111-4111-8111-111111111111";
const OTHER_ID = "22222222-2222-4222-8222-222222222222";

const mocks = vi.hoisted(() => {
  const supabase = {
    auth: { getUser: vi.fn() },
  };
  return {
    supabase,
    recordAuditEvent: vi.fn<(event: unknown) => Promise<void>>(async () => undefined),
    saveProfileDetails: vi.fn(),
    saveEducation: vi.fn(),
    saveWorkExperience: vi.fn(),
    deleteEntry: vi.fn(),
    loadProfileDetails: vi.fn(),
    setPhotoPath: vi.fn(),
    uploadPhoto: vi.fn(),
    removePhoto: vi.fn(),
  };
});

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({
  createServerSupabaseClient: vi.fn(async () => mocks.supabase),
}));
vi.mock("@/services/audit", () => ({ recordAuditEvent: mocks.recordAuditEvent }));
vi.mock("@/services/profile", () => ({
  saveProfileDetails: mocks.saveProfileDetails,
  saveEducation: mocks.saveEducation,
  saveWorkExperience: mocks.saveWorkExperience,
  deleteEntry: mocks.deleteEntry,
  loadProfileDetails: mocks.loadProfileDetails,
  setPhotoPath: mocks.setPhotoPath,
  uploadPhoto: mocks.uploadPhoto,
  removePhoto: mocks.removePhoto,
}));

import {
  deleteEducationAction,
  removeProfilePhotoAction,
  saveProfileDetailsAction,
  uploadProfilePhotoAction,
} from "@/features/profile/actions";
import { PHOTO_MAX_BYTES } from "@/lib/validations/profile";

const validDetails = {
  headline: "Developer",
  about: "",
  location: "",
  preferredLocations: "Pune, Remote",
  workPreferences: ["remote"],
  careerGoals: "",
  githubUrl: "",
  portfolioUrl: "",
};

const PNG_BYTES = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0];
const EXE_BYTES = [0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00, 0x00, 0x00];

function photoForm(bytes: number[], name = "avatar.jpg", type = "image/jpeg") {
  const form = new FormData();
  form.append("photo", new File([Uint8Array.from(bytes)], name, { type }));
  return form;
}

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  mocks.recordAuditEvent.mockClear();
  mocks.supabase.auth.getUser.mockReset();
  mocks.supabase.auth.getUser.mockResolvedValue({ data: { user: { id: USER_ID } } });
  for (const key of [
    "saveProfileDetails",
    "saveEducation",
    "saveWorkExperience",
    "deleteEntry",
    "loadProfileDetails",
    "setPhotoPath",
    "uploadPhoto",
    "removePhoto",
  ] as const) {
    mocks[key].mockReset();
  }
});

describe("saveProfileDetailsAction", () => {
  it("refuses a request with no signed-in user and writes nothing", async () => {
    mocks.supabase.auth.getUser.mockResolvedValueOnce({ data: { user: null } });
    const result = await saveProfileDetailsAction(validDetails);
    expect(result.status).toBe("error");
    expect(mocks.saveProfileDetails).not.toHaveBeenCalled();
  });

  it("rejects an invalid link before any database call", async () => {
    const result = await saveProfileDetailsAction({ ...validDetails, githubUrl: "https://example.com/x" });
    expect(result).toMatchObject({ status: "error" });
    expect(mocks.saveProfileDetails).not.toHaveBeenCalled();
  });

  it("saves the split list of locations for the signed-in user", async () => {
    mocks.saveProfileDetails.mockResolvedValueOnce(true);
    const result = await saveProfileDetailsAction(validDetails);
    expect(result.status).toBe("ok");
    expect(mocks.saveProfileDetails).toHaveBeenCalledWith(
      mocks.supabase,
      USER_ID,
      expect.objectContaining({ preferredLocations: ["Pune", "Remote"], workPreferences: ["remote"] }),
    );
  });

  it("records an audit event that names the section, not the values", async () => {
    mocks.saveProfileDetails.mockResolvedValueOnce(true);
    await saveProfileDetailsAction({ ...validDetails, about: "A private sentence about me." });
    const event = mocks.recordAuditEvent.mock.calls[0]?.[0] as { metadata: Record<string, unknown> };
    expect(event.metadata).toEqual({ section: "details" });
    expect(JSON.stringify(mocks.recordAuditEvent.mock.calls)).not.toContain("private sentence");
  });

  it("reports a save as failed when the database changed no row", async () => {
    mocks.saveProfileDetails.mockResolvedValueOnce(false);
    const result = await saveProfileDetailsAction(validDetails);
    expect(result.status).toBe("error");
    expect(mocks.recordAuditEvent).not.toHaveBeenCalled();
  });
});

describe("deleteEducationAction", () => {
  it("reports not found when no owned row was deleted", async () => {
    mocks.deleteEntry.mockResolvedValueOnce(false);
    const result = await deleteEducationAction({ id: crypto.randomUUID() });
    expect(result).toMatchObject({ status: "error" });
    expect(mocks.recordAuditEvent).not.toHaveBeenCalled();
  });

  it("refuses a malformed id before any database call", async () => {
    const result = await deleteEducationAction({ id: "not-a-uuid" });
    expect(result.status).toBe("error");
    expect(mocks.deleteEntry).not.toHaveBeenCalled();
  });
});

describe("uploadProfilePhotoAction", () => {
  it("refuses an executable renamed to .jpg, before any storage call", async () => {
    const result = await uploadProfilePhotoAction(photoForm(EXE_BYTES));
    expect(result).toMatchObject({ status: "error", fieldErrors: { photo: expect.stringMatching(/JPEG, PNG or WebP/) } });
    expect(mocks.uploadPhoto).not.toHaveBeenCalled();
    expect(mocks.setPhotoPath).not.toHaveBeenCalled();
  });

  it("refuses a file larger than the limit, before reading it", async () => {
    const big = new File([new Uint8Array(PHOTO_MAX_BYTES + 1)], "big.png", { type: "image/png" });
    const form = new FormData();
    form.append("photo", big);
    const result = await uploadProfilePhotoAction(form);
    expect(result).toMatchObject({ status: "error", fieldErrors: { photo: expect.stringMatching(/2 MB/) } });
    expect(mocks.uploadPhoto).not.toHaveBeenCalled();
  });

  it("refuses a request with no file", async () => {
    const result = await uploadProfilePhotoAction(new FormData());
    expect(result.status).toBe("error");
    expect(mocks.uploadPhoto).not.toHaveBeenCalled();
  });

  it("uploads a real PNG under the user's own folder, using the detected type", async () => {
    mocks.uploadPhoto.mockResolvedValueOnce(true);
    mocks.loadProfileDetails.mockResolvedValueOnce({ photoPath: null });
    mocks.setPhotoPath.mockResolvedValueOnce(true);

    const result = await uploadProfilePhotoAction(photoForm(PNG_BYTES, "not-really.jpg", "image/jpeg"));

    expect(result.status).toBe("ok");
    const [, path, , contentType] = mocks.uploadPhoto.mock.calls[0] as [unknown, string, unknown, string];
    expect(path.startsWith(`${USER_ID}/`)).toBe(true);
    expect(path.endsWith(".png")).toBe(true);
    expect(contentType).toBe("image/png");
  });

  it("removes the previous photo when it is in the user's own folder", async () => {
    const previous = `${USER_ID}/old.png`;
    mocks.uploadPhoto.mockResolvedValueOnce(true);
    mocks.loadProfileDetails.mockResolvedValueOnce({ photoPath: previous });
    mocks.setPhotoPath.mockResolvedValueOnce(true);

    await uploadProfilePhotoAction(photoForm(PNG_BYTES, "a.png", "image/png"));
    expect(mocks.removePhoto).toHaveBeenCalledWith(mocks.supabase, previous);
  });

  it("never removes a previous path that belongs to another user", async () => {
    mocks.uploadPhoto.mockResolvedValueOnce(true);
    mocks.loadProfileDetails.mockResolvedValueOnce({ photoPath: `${OTHER_ID}/their.png` });
    mocks.setPhotoPath.mockResolvedValueOnce(true);

    await uploadProfilePhotoAction(photoForm(PNG_BYTES, "a.png", "image/png"));
    expect(mocks.removePhoto).not.toHaveBeenCalled();
  });

  it("removes the just-uploaded file if the profile update fails", async () => {
    mocks.uploadPhoto.mockResolvedValueOnce(true);
    mocks.loadProfileDetails.mockResolvedValueOnce({ photoPath: null });
    mocks.setPhotoPath.mockResolvedValueOnce(false);

    const result = await uploadProfilePhotoAction(photoForm(PNG_BYTES, "a.png", "image/png"));
    expect(result.status).toBe("error");
    expect(mocks.removePhoto).toHaveBeenCalledTimes(1);
    const [, path] = mocks.removePhoto.mock.calls[0] as [unknown, string];
    expect(path.startsWith(`${USER_ID}/`)).toBe(true);
  });
});

describe("removeProfilePhotoAction", () => {
  it("does not delete the stored file when clearing the profile row fails", async () => {
    mocks.loadProfileDetails.mockResolvedValueOnce({ photoPath: `${USER_ID}/a.png` });
    mocks.setPhotoPath.mockResolvedValueOnce(false);
    const result = await removeProfilePhotoAction();
    expect(result.status).toBe("error");
    expect(mocks.removePhoto).not.toHaveBeenCalled();
  });

  it("clears the path and deletes the owned file", async () => {
    mocks.loadProfileDetails.mockResolvedValueOnce({ photoPath: `${USER_ID}/a.png` });
    mocks.setPhotoPath.mockResolvedValueOnce(true);
    const result = await removeProfilePhotoAction();
    expect(result.status).toBe("ok");
    expect(mocks.setPhotoPath).toHaveBeenCalledWith(mocks.supabase, USER_ID, null);
    expect(mocks.removePhoto).toHaveBeenCalledWith(mocks.supabase, `${USER_ID}/a.png`);
  });
});
