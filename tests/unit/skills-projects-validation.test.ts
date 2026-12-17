import { describe, expect, it } from "vitest";
import {
  addCatalogSkillSchema,
  addCustomSkillSchema,
  parseTechnologies,
  projectLinkSchema,
  projectSchema,
  softSkillSchema,
} from "@/lib/validations/skills-projects";

describe("skills and projects validation", () => {
  it("accepts a valid catalog skill with optional proficiency", () => {
    const res = addCatalogSkillSchema.safeParse({
      skillId: "550e8400-e29b-41d4-a716-446655440000",
      proficiency: "advanced",
    });
    expect(res.success).toBe(true);
  });

  it("rejects an invalid catalog skill id or proficiency", () => {
    expect(
      addCatalogSkillSchema.safeParse({ skillId: "not-a-uuid", proficiency: "" }).success,
    ).toBe(false);
    expect(
      addCatalogSkillSchema.safeParse({
        skillId: "550e8400-e29b-41d4-a716-446655440000",
        proficiency: "master",
      }).success,
    ).toBe(false);
  });

  it("validates custom skills and soft skills", () => {
    expect(addCustomSkillSchema.safeParse({ customName: "  Embedded C  ", proficiency: "" }).success).toBe(true);
    expect(addCustomSkillSchema.safeParse({ customName: "   ", proficiency: "" }).success).toBe(false);
    expect(softSkillSchema.safeParse({ name: "Mentoring" }).success).toBe(true);
    expect(softSkillSchema.safeParse({ name: "" }).success).toBe(false);
  });

  it("parses technologies, deduplicating case-insensitively", () => {
    expect(parseTechnologies("Next.js, next.js, PostgreSQL, , Tailwind CSS")).toEqual([
      "Next.js",
      "PostgreSQL",
      "Tailwind CSS",
    ]);
  });

  it("validates project links to http/https only", () => {
    expect(projectLinkSchema.safeParse({ label: "Demo", url: "https://example.com" }).success).toBe(true);
    expect(projectLinkSchema.safeParse({ label: "Local", url: "http://example.com" }).success).toBe(true);
    expect(projectLinkSchema.safeParse({ label: "Bad", url: "javascript:alert(1)" }).success).toBe(false);
  });

  it("validates project dates, technology limits, and visibility", () => {
    const valid = projectSchema.safeParse({
      title: "HireDesk",
      role: "Full-stack engineer",
      description: "Built the profile workspace.",
      startDate: "2026-01-10",
      endDate: "2026-06-15",
      technologiesText: "Next.js, PostgreSQL",
      links: [{ label: "Repo", url: "https://github.com/example/hiredesk" }],
      visibility: "public",
    });
    expect(valid.success).toBe(true);

    const badDates = projectSchema.safeParse({
      title: "HireDesk",
      role: "",
      description: "",
      startDate: "2026-06-15",
      endDate: "2026-01-10",
      technologiesText: "",
      links: [],
      visibility: "private",
    });
    expect(badDates.success).toBe(false);

    const tooManyTech = projectSchema.safeParse({
      title: "HireDesk",
      role: "",
      description: "",
      startDate: "",
      endDate: "",
      technologiesText: Array.from({ length: 16 }, (_, i) => `Tech${i}`).join(", "),
      links: [],
      visibility: "private",
    });
    expect(tooManyTech.success).toBe(false);
  });
});
