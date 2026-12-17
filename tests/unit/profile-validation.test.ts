import { describe, expect, it } from "vitest";
import {
  educationSchema,
  entryIdSchema,
  isCalendarDate,
  parsePreferredLocations,
  profileDetailsSchema,
  workExperienceSchema,
} from "@/lib/validations/profile";

const validDetails = {
  headline: "Frontend developer",
  about: "I build interfaces.",
  location: "Pune",
  preferredLocations: "Bengaluru, Remote",
  workPreferences: ["remote"],
  careerGoals: "Lead a product team.",
  githubUrl: "https://github.com/asha",
  portfolioUrl: "https://asha.example",
};

describe("profileDetailsSchema", () => {
  it("accepts a complete, valid set of details", () => {
    expect(profileDetailsSchema.safeParse(validDetails).success).toBe(true);
  });

  it("accepts every field empty, because each field is optional", () => {
    const empty = {
      headline: "",
      about: "",
      location: "",
      preferredLocations: "",
      workPreferences: [],
      careerGoals: "",
      githubUrl: "",
      portfolioUrl: "",
    };
    expect(profileDetailsSchema.safeParse(empty).success).toBe(true);
  });

  it("rejects a GitHub link that does not point to github.com", () => {
    const result = profileDetailsSchema.safeParse({ ...validDetails, githubUrl: "https://example.com/asha" });
    expect(result.success).toBe(false);
    expect(JSON.stringify(result)).toMatch(/github\.com/);
  });

  it("rejects a portfolio link that is not https", () => {
    const result = profileDetailsSchema.safeParse({ ...validDetails, portfolioUrl: "http://asha.example" });
    expect(result.success).toBe(false);
  });

  it("rejects a javascript: link", () => {
    const result = profileDetailsSchema.safeParse({ ...validDetails, portfolioUrl: "javascript:alert(1)" });
    expect(result.success).toBe(false);
  });

  it("rejects an unknown work preference", () => {
    const result = profileDetailsSchema.safeParse({ ...validDetails, workPreferences: ["nights"] });
    expect(result.success).toBe(false);
  });

  it("rejects more than 10 preferred locations", () => {
    const eleven = Array.from({ length: 11 }, (_, i) => `City ${i}`).join(", ");
    const result = profileDetailsSchema.safeParse({ ...validDetails, preferredLocations: eleven });
    expect(result.success).toBe(false);
  });

  it("rejects an about section over 2000 characters", () => {
    const result = profileDetailsSchema.safeParse({ ...validDetails, about: "a".repeat(2001) });
    expect(result.success).toBe(false);
  });
});

describe("parsePreferredLocations", () => {
  it("splits on commas, trims, and drops empty items", () => {
    expect(parsePreferredLocations(" Pune ,, Remote , ")).toEqual({ ok: true, value: ["Pune", "Remote"] });
  });

  it("refuses an item over 80 characters", () => {
    const result = parsePreferredLocations("x".repeat(81));
    expect(result.ok).toBe(false);
  });
});

describe("isCalendarDate", () => {
  it("accepts a real date", () => {
    expect(isCalendarDate("2024-02-29")).toBe(true);
  });

  it("rejects a date that does not exist", () => {
    expect(isCalendarDate("2026-02-30")).toBe(false);
  });

  it("rejects a date in another format", () => {
    expect(isCalendarDate("10/12/2026")).toBe(false);
  });
});

describe("educationSchema", () => {
  const base = {
    institution: "IIT Madras",
    degree: "B.Tech",
    fieldOfStudy: "Computer Science",
    startDate: "2019-07-01",
    endDate: "2023-05-31",
    description: "",
  };

  it("accepts an entry with an end date after the start", () => {
    expect(educationSchema.safeParse(base).success).toBe(true);
  });

  it("accepts an entry with no end date while still studying", () => {
    expect(educationSchema.safeParse({ ...base, endDate: "" }).success).toBe(true);
  });

  it("rejects an end date before the start date", () => {
    const result = educationSchema.safeParse({ ...base, endDate: "2018-01-01" });
    expect(result.success).toBe(false);
  });

  it("rejects an empty institution", () => {
    const result = educationSchema.safeParse({ ...base, institution: "   " });
    expect(result.success).toBe(false);
  });

  it("rejects an impossible start date", () => {
    const result = educationSchema.safeParse({ ...base, startDate: "2026-02-30" });
    expect(result.success).toBe(false);
  });
});

describe("workExperienceSchema", () => {
  const base = {
    company: "Acme",
    jobTitle: "Engineer",
    location: "Remote",
    startDate: "2022-01-01",
    endDate: "2024-01-01",
    isCurrent: false,
    description: "",
  };

  it("accepts a past role with an end date", () => {
    expect(workExperienceSchema.safeParse(base).success).toBe(true);
  });

  it("accepts a current role with no end date", () => {
    expect(workExperienceSchema.safeParse({ ...base, endDate: "", isCurrent: true }).success).toBe(true);
  });

  it("rejects a current role that also has an end date", () => {
    const result = workExperienceSchema.safeParse({ ...base, isCurrent: true });
    expect(result.success).toBe(false);
  });
});

describe("entryIdSchema", () => {
  it("accepts a UUID", () => {
    expect(entryIdSchema.safeParse({ id: crypto.randomUUID() }).success).toBe(true);
  });

  it("rejects a value that is not a UUID", () => {
    expect(entryIdSchema.safeParse({ id: "1; drop table profiles" }).success).toBe(false);
  });
});
