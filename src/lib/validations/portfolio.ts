import { z } from "zod";

export const HANDLE_MIN = 3;
export const HANDLE_MAX = 40;
export const HANDLE_REGEX = /^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])$/;

export const RESERVED_HANDLES = new Set([
  "admin",
  "api",
  "auth",
  "dashboard",
  "evidence",
  "login",
  "logout",
  "onboarding",
  "p",
  "portfolio",
  "privacy",
  "profile",
  "recruiter",
  "register",
  "resumes",
  "settings",
  "skills",
]);

export function isValidHandle(value: string): boolean {
  return HANDLE_REGEX.test(value) && !RESERVED_HANDLES.has(value);
}

export const portfolioSettingsSchema = z
  .object({
    handle: z
      .string()
      .trim()
      .toLowerCase()
      .refine(
        (v) => v === "" || HANDLE_REGEX.test(v),
        `Use ${HANDLE_MIN}–${HANDLE_MAX} lowercase letters, numbers, or hyphens (no leading/trailing hyphen).`,
      )
      .refine((v) => v === "" || !RESERVED_HANDLES.has(v), "That handle is reserved."),
    publicProfile: z.boolean(),
    showAbout: z.boolean(),
    showSkills: z.boolean(),
    showProjects: z.boolean(),
    showEvidence: z.boolean(),
  })
  .superRefine((data, ctx) => {
    if (data.publicProfile && !data.handle) {
      ctx.addIssue({
        code: "custom",
        path: ["handle"],
        message: "Choose a handle before making your portfolio public.",
      });
    }
  });

export type PortfolioSettingsValues = z.infer<typeof portfolioSettingsSchema>;
