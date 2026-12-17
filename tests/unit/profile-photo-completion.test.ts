import { describe, expect, it } from "vitest";
import { computeCompletion, COMPLETION_RULES, type CompletionInput } from "@/lib/profile/completion";
import { detectPhotoType, photoExtension } from "@/lib/profile/photo";
import { formatDateRange, formatMonthYear } from "@/lib/profile/format";

const bytes = (...values: number[]) => Uint8Array.from(values);

describe("detectPhotoType", () => {
  it("recognises a JPEG by its start-of-image marker", () => {
    expect(detectPhotoType(bytes(0xff, 0xd8, 0xff, 0xe0, 0, 0x10))).toBe("image/jpeg");
  });

  it("recognises a PNG by its eight-byte signature", () => {
    expect(detectPhotoType(bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0))).toBe("image/png");
  });

  it("recognises a WebP by RIFF and WEBP markers", () => {
    const webp = [0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50];
    expect(detectPhotoType(Uint8Array.from(webp))).toBe("image/webp");
  });

  it("refuses an executable renamed to .jpg (MZ header)", () => {
    expect(detectPhotoType(bytes(0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00, 0x00, 0x00))).toBeNull();
  });

  it("refuses a PDF", () => {
    const pdf = Array.from("%PDF-1.7\n", (c) => c.charCodeAt(0));
    expect(detectPhotoType(Uint8Array.from(pdf))).toBeNull();
  });

  it("refuses a file too short to hold any signature", () => {
    expect(detectPhotoType(bytes(0xff, 0xd8))).toBeNull();
    expect(detectPhotoType(new Uint8Array())).toBeNull();
  });

  it("refuses RIFF data that is not WebP (for example a WAV file)", () => {
    const wav = [0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x41, 0x56, 0x45];
    expect(detectPhotoType(Uint8Array.from(wav))).toBeNull();
  });

  it("maps each type to a file extension", () => {
    expect(photoExtension("image/jpeg")).toBe("jpg");
    expect(photoExtension("image/png")).toBe("png");
    expect(photoExtension("image/webp")).toBe("webp");
  });
});

const emptyInput: CompletionInput = {
  fullName: null,
  headline: null,
  about: null,
  location: null,
  workPreferences: [],
  careerGoals: null,
  hasPhoto: false,
  educationCount: 0,
  experienceCount: 0,
  githubUrl: null,
  portfolioUrl: null,
};

const fullInput: CompletionInput = {
  fullName: "Asha Rao",
  headline: "Developer",
  about: "About me",
  location: "Pune",
  workPreferences: ["remote"],
  careerGoals: "Grow",
  hasPhoto: true,
  educationCount: 1,
  experienceCount: 1,
  githubUrl: "https://github.com/asha",
  portfolioUrl: null,
};

describe("computeCompletion", () => {
  it("is 0% and lists every rule as missing for an empty profile", () => {
    const result = computeCompletion(emptyInput);
    expect(result.percent).toBe(0);
    expect(result.completed).toEqual([]);
    expect(result.missing).toHaveLength(COMPLETION_RULES.length);
  });

  it("is 100% when every rule is met", () => {
    const result = computeCompletion(fullInput);
    expect(result.percent).toBe(100);
    expect(result.missing).toEqual([]);
  });

  it("counts a portfolio link as meeting the link rule, even without GitHub", () => {
    const result = computeCompletion({ ...fullInput, githubUrl: null, portfolioUrl: "https://asha.example" });
    expect(result.missing.map((rule) => rule.key)).not.toContain("link");
  });

  it("treats whitespace-only text as not filled in", () => {
    const result = computeCompletion({ ...emptyInput, about: "    " });
    expect(result.completed.map((rule) => rule.key)).not.toContain("about");
  });

  it("gives every rule a visible 'counts when' description", () => {
    for (const rule of COMPLETION_RULES) {
      expect(rule.countsWhen.length).toBeGreaterThan(10);
    }
  });

  it("rounds the percentage to a whole number", () => {
    // One of the ten rules is met, so 10%.
    const result = computeCompletion({ ...emptyInput, fullName: "A" });
    expect(result.percent).toBe(10);
  });
});

describe("formatDateRange", () => {
  it("formats a closed range as month and year", () => {
    expect(formatDateRange("2019-07-01", "2023-05-31")).toBe("Jul 2019 – May 2023");
  });

  it("shows Present for a current role", () => {
    expect(formatDateRange("2022-01-01", null, true)).toBe("Jan 2022 – Present");
  });

  it("shows only the start when there is no end date and the role is not current", () => {
    expect(formatDateRange("2022-01-01", null)).toBe("Jan 2022");
  });

  it("does not shift the day across a month boundary", () => {
    // 2024-03-01 must still read March, not February, regardless of the machine's timezone.
    expect(formatMonthYear("2024-03-01")).toBe("Mar 2024");
  });
});
