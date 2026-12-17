import { describe, expect, it } from "vitest";
import { computeDashboardSummary } from "@/lib/dashboard/summary";

describe("dashboard summary", () => {
  it("counts evidence by verification status and derives next steps only from missing data", () => {
    const summary = computeDashboardSummary({
      completion: { percent: 60, done: 6, total: 10 },
      evidence: [
        {
          id: "1",
          title: "Repo",
          description: null,
          evidence_type: "github_repo",
          url: "https://github.com/a/b",
          storage_path: null,
          occurred_on: null,
          source: "self_reported",
          verification_status: "unverified",
          verified_by: null,
          verified_at: null,
          visibility: "private",
          created_at: "2026-12-11T00:00:00Z",
          skills: [],
        },
        {
          id: "2",
          title: "Cert",
          description: null,
          evidence_type: "certificate",
          url: "https://example.com/cert",
          storage_path: null,
          occurred_on: null,
          source: "self_reported",
          verification_status: "verified",
          verified_by: "admin-1",
          verified_at: "2026-12-11T00:00:00Z",
          visibility: "public",
          created_at: "2026-12-11T00:00:00Z",
          skills: [],
        },
      ],
      resumes: [],
      portfolio: {
        handle: null,
        public_profile: false,
        show_about: true,
        show_skills: true,
        show_projects: true,
        show_evidence: true,
      },
    });

    expect(summary.evidence).toEqual({
      total: 2,
      unverified: 1,
      link_checked: 0,
      verified: 1,
    });
    expect(summary.resumes).toEqual({ count: 0, primaryFilename: null });
    expect(summary.nextSteps.map((s) => s.href)).toEqual([
      "/profile",
      "/resumes",
      "/portfolio",
    ]);
  });

  it("returns no next steps when profile, resume, evidence, and handle are all present", () => {
    const summary = computeDashboardSummary({
      completion: { percent: 100, done: 10, total: 10 },
      evidence: [
        {
          id: "1",
          title: "Repo",
          description: null,
          evidence_type: "github_repo",
          url: "https://github.com/a/b",
          storage_path: null,
          occurred_on: null,
          source: "self_reported",
          verification_status: "unverified",
          verified_by: null,
          verified_at: null,
          visibility: "public",
          created_at: "2026-12-11T00:00:00Z",
          skills: [],
        },
      ],
      resumes: [
        {
          id: "r1",
          storage_path: "u/r1.pdf",
          original_filename: "cv.pdf",
          mime_type: "application/pdf",
          byte_size: 1024,
          sha256: "a".repeat(64),
          is_primary: true,
          status: "stored",
          created_at: "2026-12-11T00:00:00Z",
        },
      ],
      portfolio: {
        handle: "priya-sharma",
        public_profile: true,
        show_about: true,
        show_skills: true,
        show_projects: true,
        show_evidence: true,
      },
    });

    expect(summary.nextSteps).toEqual([]);
    expect(summary.resumes.primaryFilename).toBe("cv.pdf");
  });
});
