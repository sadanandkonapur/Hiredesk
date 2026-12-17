import { z } from "zod";

export const privacySettingsSchema = z.object({
  publicProfile: z.boolean(),
  discoverableForRecruiters: z.boolean(),
  discoverableForCollaborators: z.boolean(),
});

export const withdrawConsentSchema = z.object({
  consentType: z.string().trim().min(1, "Invalid consent type.").max(80),
});

export const deleteAccountSchema = z.object({
  confirmation: z.literal("DELETE", {
    error: "Type DELETE in capital letters to confirm account deletion.",
  }),
});

export type PrivacySettingsValues = z.infer<typeof privacySettingsSchema>;
export type DeleteAccountValues = z.infer<typeof deleteAccountSchema>;
