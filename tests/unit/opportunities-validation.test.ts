import { describe, expect, it } from "vitest";
import { applyToOpportunitySchema } from "@/lib/validations/opportunities";

describe("opportunity application validation", () => {
  it("accepts a valid application with optional resume and cover note", () => {
    expect(
      applyToOpportunitySchema.safeParse({
        opportunityId: "a0000000-0000-4000-8000-000000000001",
        resumeId: "",
        coverNote: "Interested in this role.",
      }).success,
    ).toBe(true);
  });

  it("rejects invalid opportunity id or overly long cover note", () => {
    expect(
      applyToOpportunitySchema.safeParse({
        opportunityId: "bad-id",
        resumeId: "",
        coverNote: "",
      }).success,
    ).toBe(false);
    expect(
      applyToOpportunitySchema.safeParse({
        opportunityId: "a0000000-0000-4000-8000-000000000001",
        resumeId: "",
        coverNote: "x".repeat(2001),
      }).success,
    ).toBe(false);
  });
});
