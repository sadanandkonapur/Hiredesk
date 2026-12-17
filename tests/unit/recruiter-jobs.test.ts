import { describe, expect, it } from "vitest";
import { canManageOrgJobs, recruiterJobSchema } from "@/lib/validations/recruiter-jobs";

describe("recruiter job validation and permissions", () => {
  it("allows owner, admin, and recruiter to manage jobs, but not viewer", () => {
    expect(canManageOrgJobs("owner")).toBe(true);
    expect(canManageOrgJobs("admin")).toBe(true);
    expect(canManageOrgJobs("recruiter")).toBe(true);
    expect(canManageOrgJobs("viewer")).toBe(false);
  });

  it("validates recruiter job draft fields", () => {
    expect(
      recruiterJobSchema.safeParse({
        organizationId: "11111111-1111-4111-8111-111111111111",
        kind: "full_time",
        title: "Senior Backend Engineer",
        summary: "Build PostgreSQL and Next.js services.",
        description: "Full description of the role with requirements and team context.",
        workMode: "remote",
        locationsText: "Bengaluru, Remote",
        compensationText: "₹20L – ₹28L",
        deadline: "2027-01-15",
      }).success,
    ).toBe(true);
  });
});
