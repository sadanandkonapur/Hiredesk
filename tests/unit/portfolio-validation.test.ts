import { describe, expect, it } from "vitest";
import { isValidHandle, portfolioSettingsSchema } from "@/lib/validations/portfolio";

describe("portfolio handle and settings validation", () => {
  it("accepts valid lowercase handles and rejects reserved or malformed handles", () => {
    expect(isValidHandle("priya-sharma")).toBe(true);
    expect(isValidHandle("dev123")).toBe(true);
    expect(isValidHandle("ab")).toBe(false);
    expect(isValidHandle("-leading")).toBe(false);
    expect(isValidHandle("UpperCase")).toBe(false);
    expect(isValidHandle("admin")).toBe(false);
    expect(isValidHandle("portfolio")).toBe(false);
  });

  it("requires a handle when publicProfile is true", () => {
    const res = portfolioSettingsSchema.safeParse({
      handle: "",
      publicProfile: true,
      showAbout: true,
      showSkills: true,
      showProjects: true,
      showEvidence: true,
    });
    expect(res.success).toBe(false);
  });

  it("accepts a private portfolio with an empty handle", () => {
    const res = portfolioSettingsSchema.safeParse({
      handle: "",
      publicProfile: false,
      showAbout: true,
      showSkills: true,
      showProjects: true,
      showEvidence: true,
    });
    expect(res.success).toBe(true);
  });
});
