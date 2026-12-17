import { z } from "zod";

/**
 * Profile schemas shared by React Hook Form (client) and Server Actions (server).
 * Server actions parse their input again. Nothing here is trusted on its own.
 *
 * Schemas take plain strings and arrays, with no transforms. Parsing a comma-separated
 * list happens in parsePreferredLocations, so form types and server types are the same.
 */

export const ABOUT_MAX_LENGTH = 2000;
export const LOCATION_MAX_LENGTH = 120;
export const CAREER_GOALS_MAX_LENGTH = 1000;
export const URL_MAX_LENGTH = 200;
export const PREFERRED_LOCATIONS_MAX_COUNT = 10;
export const PREFERRED_LOCATION_MAX_LENGTH = 80;
export const PREFERRED_LOCATIONS_INPUT_MAX_LENGTH = 500;
export const ENTRY_TEXT_MAX_LENGTH = 200;
export const ENTRY_DESCRIPTION_MAX_LENGTH = 1000;
export const EXPERIENCE_DESCRIPTION_MAX_LENGTH = 2000;

export const WORK_PREFERENCES = ["remote", "hybrid", "on_site"] as const;
export type WorkPreference = (typeof WORK_PREFERENCES)[number];

export const WORK_PREFERENCE_LABELS: Record<WorkPreference, string> = {
  remote: "Remote",
  hybrid: "Hybrid",
  on_site: "On-site",
};

/** Splits "Bengaluru, Pune" into a clean list. Returns null with a message when a rule is broken. */
export function parsePreferredLocations(text: string): { ok: true; value: string[] } | { ok: false; message: string } {
  const items = text
    .split(",")
    .map((item) => item.trim())
    .filter((item) => item.length > 0);
  if (items.length > PREFERRED_LOCATIONS_MAX_COUNT) {
    return { ok: false, message: `Add up to ${PREFERRED_LOCATIONS_MAX_COUNT} locations.` };
  }
  if (items.some((item) => item.length > PREFERRED_LOCATION_MAX_LENGTH)) {
    return { ok: false, message: `Each location must be ${PREFERRED_LOCATION_MAX_LENGTH} characters or fewer.` };
  }
  return { ok: true, value: items };
}

/** True for a real calendar date in YYYY-MM-DD form. Rejects 2026-02-30. */
export function isCalendarDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

const optionalText = (max: number, message: string) =>
  z.string().trim().max(max, { error: message });

/** Accepts an empty string (not set) or an https link. GitHub links must point to github.com. */
function httpsLink(options: { host?: string; label: string }) {
  return z
    .string()
    .trim()
    .max(URL_MAX_LENGTH, { error: `${options.label} must be ${URL_MAX_LENGTH} characters or fewer.` })
    .refine(
      (value) => {
        if (value === "") return true;
        try {
          const url = new URL(value);
          if (url.protocol !== "https:") return false;
          if (options.host && url.hostname !== options.host && url.hostname !== `www.${options.host}`) return false;
          return true;
        } catch {
          return false;
        }
      },
      {
        error: options.host
          ? `Enter a full https://${options.host}/ link.`
          : `Enter a full link that starts with https://.`,
      },
    );
}

export const profileDetailsSchema = z
  .object({
    headline: optionalText(120, "Headline must be 120 characters or fewer."),
    about: optionalText(ABOUT_MAX_LENGTH, `About must be ${ABOUT_MAX_LENGTH} characters or fewer.`),
    location: optionalText(LOCATION_MAX_LENGTH, `Location must be ${LOCATION_MAX_LENGTH} characters or fewer.`),
    preferredLocations: z
      .string()
      .trim()
      .max(PREFERRED_LOCATIONS_INPUT_MAX_LENGTH, {
        error: `Preferred locations must be ${PREFERRED_LOCATIONS_INPUT_MAX_LENGTH} characters or fewer.`,
      }),
    workPreferences: z.array(z.enum(WORK_PREFERENCES, { error: "Choose a valid work preference." })).max(3),
    careerGoals: optionalText(CAREER_GOALS_MAX_LENGTH, `Career goals must be ${CAREER_GOALS_MAX_LENGTH} characters or fewer.`),
    githubUrl: httpsLink({ host: "github.com", label: "GitHub link" }),
    portfolioUrl: httpsLink({ label: "Portfolio link" }),
  })
  .superRefine((value, ctx) => {
    const parsed = parsePreferredLocations(value.preferredLocations);
    if (!parsed.ok) {
      ctx.addIssue({ code: "custom", path: ["preferredLocations"], message: parsed.message });
    }
  });

const entryDate = (label: string) =>
  z
    .string()
    .trim()
    .refine((value) => isCalendarDate(value), { error: `Enter a valid ${label} date.` });

const optionalEntryDate = (label: string) =>
  z
    .string()
    .trim()
    .refine((value) => value === "" || isCalendarDate(value), { error: `Enter a valid ${label} date.` });

export const educationSchema = z
  .object({
    id: z.string().trim().optional(),
    institution: z
      .string()
      .trim()
      .min(1, { error: "Enter the school or institution." })
      .max(ENTRY_TEXT_MAX_LENGTH, { error: `Institution must be ${ENTRY_TEXT_MAX_LENGTH} characters or fewer.` }),
    degree: optionalText(ENTRY_TEXT_MAX_LENGTH, `Degree must be ${ENTRY_TEXT_MAX_LENGTH} characters or fewer.`),
    fieldOfStudy: optionalText(ENTRY_TEXT_MAX_LENGTH, `Field of study must be ${ENTRY_TEXT_MAX_LENGTH} characters or fewer.`),
    startDate: entryDate("start"),
    endDate: optionalEntryDate("end"),
    description: optionalText(ENTRY_DESCRIPTION_MAX_LENGTH, `Description must be ${ENTRY_DESCRIPTION_MAX_LENGTH} characters or fewer.`),
  })
  .superRefine((value, ctx) => {
    if (value.endDate && value.endDate < value.startDate) {
      ctx.addIssue({ code: "custom", path: ["endDate"], message: "End date cannot be before the start date." });
    }
  });

export const workExperienceSchema = z
  .object({
    id: z.string().trim().optional(),
    company: z
      .string()
      .trim()
      .min(1, { error: "Enter the company name." })
      .max(ENTRY_TEXT_MAX_LENGTH, { error: `Company must be ${ENTRY_TEXT_MAX_LENGTH} characters or fewer.` }),
    jobTitle: z
      .string()
      .trim()
      .min(1, { error: "Enter your job title." })
      .max(ENTRY_TEXT_MAX_LENGTH, { error: `Job title must be ${ENTRY_TEXT_MAX_LENGTH} characters or fewer.` }),
    location: optionalText(LOCATION_MAX_LENGTH, `Location must be ${LOCATION_MAX_LENGTH} characters or fewer.`),
    startDate: entryDate("start"),
    endDate: optionalEntryDate("end"),
    isCurrent: z.boolean(),
    description: optionalText(
      EXPERIENCE_DESCRIPTION_MAX_LENGTH,
      `Description must be ${EXPERIENCE_DESCRIPTION_MAX_LENGTH} characters or fewer.`,
    ),
  })
  .superRefine((value, ctx) => {
    if (value.endDate && value.endDate < value.startDate) {
      ctx.addIssue({ code: "custom", path: ["endDate"], message: "End date cannot be before the start date." });
    }
    if (value.isCurrent && value.endDate) {
      ctx.addIssue({
        code: "custom",
        path: ["endDate"],
        message: "Leave the end date empty for a current role.",
      });
    }
  });

export const entryIdSchema = z.object({
  id: z.uuid({ error: "This entry could not be found." }),
});

export type ProfileDetailsInput = z.infer<typeof profileDetailsSchema>;
export type EducationInput = z.infer<typeof educationSchema>;
export type WorkExperienceInput = z.infer<typeof workExperienceSchema>;

/** Photo rules shared by the form and the server action. */
export const PHOTO_MAX_BYTES = 2 * 1024 * 1024;
export const PHOTO_MIME_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
