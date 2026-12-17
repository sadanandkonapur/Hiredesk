import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { computeRecruiterAnalytics } from "@/services/recruiter-analytics";

describe("recruiter analytics aggregation", () => {
  it("returns honest zeroed metrics for empty datasets", () => {
    const res = computeRecruiterAnalytics({
      jobs: [],
      applications: [],
      interviewsCount: 0,
      applicationEvents: [],
    });

    expect(res.overview).toEqual({
      activeJobs: 0,
      applicants: 0,
      shortlisted: 0,
      interviews: 0,
      offers: 0,
      hires: 0,
    });
    expect(res.jobPerformance).toEqual([]);
    expect(res.recruiterWorkload).toEqual([]);
  });

  it("computes overview, job performance, and workload from real rows", () => {
    const res = computeRecruiterAnalytics({
      jobs: [
        { id: "j1", title: "Backend Engineer", status: "published" },
        { id: "j2", title: "Draft Role", status: "draft" },
      ],
      applications: [
        { id: "a1", opportunity_id: "j1", status: "shortlisted" },
        { id: "a2", opportunity_id: "j1", status: "hired" },
        { id: "a3", opportunity_id: "j1", status: "offer" },
      ],
      interviewsCount: 2,
      applicationEvents: [
        { actor_id: "u1" },
        { actor_id: "u1" },
        { actor_id: "u2" },
        { actor_id: null },
      ],
    });

    expect(res.overview).toEqual({
      activeJobs: 1,
      applicants: 3,
      shortlisted: 1,
      interviews: 2,
      offers: 1,
      hires: 1,
    });
    expect(res.jobPerformance[0]).toEqual({
      jobId: "j1",
      title: "Backend Engineer",
      status: "published",
      applications: 3,
      shortlisted: 1,
      hired: 1,
    });
    expect(res.recruiterWorkload).toEqual([
      { actorId: "u1", eventsCount: 2 },
      { actorId: "u2", eventsCount: 1 },
    ]);
  });
});
