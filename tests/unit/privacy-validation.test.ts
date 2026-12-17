import { describe, expect, it } from "vitest";
import { deleteAccountSchema, privacySettingsSchema } from "@/lib/validations/privacy";

describe("privacy and deletion validation", () => {
  it("requires exact DELETE confirmation", () => {
    expect(deleteAccountSchema.safeParse({ confirmation: "DELETE" }).success).toBe(true);
    expect(deleteAccountSchema.safeParse({ confirmation: "delete" }).success).toBe(false);
    expect(deleteAccountSchema.safeParse({ confirmation: "" }).success).toBe(false);
  });

  it("validates boolean visibility flags", () => {
    expect(
      privacySettingsSchema.safeParse({
        publicProfile: false,
        discoverableForRecruiters: false,
        discoverableForCollaborators: true,
      }).success,
    ).toBe(true);
  });
});
