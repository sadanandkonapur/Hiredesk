import { z } from "zod";
import { isCalendarDate } from "./profile";

/** Shared schemas for Phase 3.2: skills, soft skills and projects. */

export const SKILL_PROFICIENCIES = ["beginner", "intermediate", "advanced", "expert"] as const;
export type SkillProficiency = (typeof SKILL_PROFICIENCIES)[number];

export const SKILL_CATEGORIES = [
  "languages",
  "frontend",
  "backend",
  "data",
  "cloud",
  "design",
  "product",
  "tools",
] as const;
export type SkillCategory = (typeof SKILL_CATEGORIES)[number];

export const PROJECT_VISIBILITIES = ["private", "public"] as const;
export type ProjectVisibility = (typeof PROJECT_VISIBILITIES)[number];

export const SKILL_NAME_MAX = 80;
export const PROJECT_TITLE_MAX = 160;
export const PROJECT_ROLE_MAX = 120;
export const PROJECT_DESCRIPTION_MAX = 2000;
export const PROJECT_TECH_MAX_COUNT = 15;
export const PROJECT_TECH_ITEM_MAX = 40;
export const PROJECT_LINKS_MAX_COUNT = 5;
export const PROJECT_LINK_LABEL_MAX = 60;
export const PROJECT_LINK_URL_MAX = 200;

const proficiencyField = z.union([
  z.literal(""),
  z.enum(SKILL_PROFICIENCIES, { error: "Select a valid proficiency level." }),
]);

export const addCatalogSkillSchema = z.object({
  skillId: z.uuid({ error: "Select a skill from the catalog." }),
  proficiency: proficiencyField,
});

export const addCustomSkillSchema = z.object({
  customName: z
    .string()
    .trim()
    .min(1, "Enter a skill name.")
    .max(SKILL_NAME_MAX, `Keep skill names under ${SKILL_NAME_MAX} characters.`),
  proficiency: proficiencyField,
});

export const updateSkillProficiencySchema = z.object({
  id: z.uuid({ error: "Invalid skill entry." }),
  proficiency: proficiencyField,
});

export const softSkillSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Enter a soft skill.")
    .max(SKILL_NAME_MAX, `Keep soft skills under ${SKILL_NAME_MAX} characters.`),
});

function isHttpOrHttpsUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export const projectLinkSchema = z.object({
  label: z
    .string()
    .trim()
    .min(1, "Add a short label for this link.")
    .max(PROJECT_LINK_LABEL_MAX, `Keep link labels under ${PROJECT_LINK_LABEL_MAX} characters.`),
  url: z
    .string()
    .trim()
    .min(1, "Enter a link URL.")
    .max(PROJECT_LINK_URL_MAX, `Keep URLs under ${PROJECT_LINK_URL_MAX} characters.`)
    .refine(isHttpOrHttpsUrl, "Enter a valid http:// or https:// URL."),
});

export function parseTechnologies(raw: string): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const part of raw.split(",")) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(trimmed);
  }
  return result;
}

const optionalDate = z
  .string()
  .trim()
  .refine((v) => v === "" || isCalendarDate(v), "Use a valid date (YYYY-MM-DD).");

export const projectSchema = z
  .object({
    id: z.union([z.literal(""), z.uuid()]).optional(),
    title: z
      .string()
      .trim()
      .min(1, "Enter a project title.")
      .max(PROJECT_TITLE_MAX, `Keep the title under ${PROJECT_TITLE_MAX} characters.`),
    role: z
      .string()
      .trim()
      .max(PROJECT_ROLE_MAX, `Keep your role under ${PROJECT_ROLE_MAX} characters.`),
    description: z
      .string()
      .trim()
      .max(
        PROJECT_DESCRIPTION_MAX,
        `Keep the description under ${PROJECT_DESCRIPTION_MAX} characters.`,
      ),
    startDate: optionalDate,
    endDate: optionalDate,
    technologiesText: z.string(),
    links: z
      .array(projectLinkSchema)
      .max(PROJECT_LINKS_MAX_COUNT, `Add at most ${PROJECT_LINKS_MAX_COUNT} links.`),
    visibility: z.enum(PROJECT_VISIBILITIES, { error: "Select private or public." }),
  })
  .superRefine((data, ctx) => {
    if (data.startDate && data.endDate && data.endDate < data.startDate) {
      ctx.addIssue({
        code: "custom",
        path: ["endDate"],
        message: "End date must be on or after the start date.",
      });
    }
    const tech = parseTechnologies(data.technologiesText);
    if (tech.length > PROJECT_TECH_MAX_COUNT) {
      ctx.addIssue({
        code: "custom",
        path: ["technologiesText"],
        message: `List at most ${PROJECT_TECH_MAX_COUNT} technologies.`,
      });
    }
    if (tech.some((item) => item.length > PROJECT_TECH_ITEM_MAX)) {
      ctx.addIssue({
        code: "custom",
        path: ["technologiesText"],
        message: `Keep each technology under ${PROJECT_TECH_ITEM_MAX} characters.`,
      });
    }
  });

export type AddCatalogSkillValues = z.infer<typeof addCatalogSkillSchema>;
export type AddCustomSkillValues = z.infer<typeof addCustomSkillSchema>;
export type UpdateSkillProficiencyValues = z.infer<typeof updateSkillProficiencySchema>;
export type SoftSkillValues = z.infer<typeof softSkillSchema>;
export type ProjectLinkValues = z.infer<typeof projectLinkSchema>;
export type ProjectFormValues = z.infer<typeof projectSchema>;
