// @vitest-environment node
import { createClient } from "@supabase/supabase-js";
import { afterEach, describe, expect, it, vi } from "vitest";
import { submitApplication } from "@/services/applications";
import { loadEmployerOpenings } from "@/services/employer-openings";
import {
  loadOpportunityById,
  loadPublishedOpportunities,
  loadSavedOpportunities,
  loadSavedOpportunityIds,
  toggleSavedOpportunity,
} from "@/services/opportunities";

vi.mock("server-only", () => ({}));
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

const id = "a0000000-0000-4000-8000-000000000001";

describe("public opportunity eligibility", () => {
  it("filters the list, detail, saved list and counts before returning data", async () => {
    const urls: URL[] = [];
    const db = createClient("https://example.invalid", "test-key", {
      global: {
        fetch: async (url) => {
          urls.push(new URL(String(url)));
          return Response.json([]);
        },
      },
    });
    await loadPublishedOpportunities(db);
    await loadOpportunityById(db, id);
    await loadSavedOpportunities(db, id);
    await loadSavedOpportunityIds(db, id);
    expect(urls).toHaveLength(4);
    for (const { pathname, searchParams } of urls) {
      const prefix = pathname.endsWith("/saved_opportunities") ? "opportunities." : "";
      if (prefix) expect(searchParams.get("select")).toContain("opportunities!inner");
      expect(searchParams.get(prefix + "is_sample")).toBe("eq.false");
      expect(searchParams.get(prefix + "status")).toBe("eq.published");
      expect(searchParams.get(prefix + "organization_id")).toBe("not.is.null");
      expect(searchParams.get(prefix + "published_at")).toMatch(/^lte\./);
      expect(searchParams.get(prefix + "or")).toMatch(/^\(deadline.is.null,deadline.gte.\d{4}-\d{2}-\d{2}\)$/);
    }
  });

  it("refuses direct saves and applications when the listing is unavailable", async () => {
    const methods: string[] = [];
    const db = createClient("https://example.invalid", "test-key", {
      global: {
        fetch: async (_, init) => {
          methods.push(init?.method ?? "GET");
          return Response.json([]);
        },
      },
    });
    expect(await toggleSavedOpportunity(db, id, id)).toEqual({ ok: false });
    expect(await submitApplication(db, id, {
      opportunityId: id, resumeId: null, coverNote: null,
    })).toEqual({ ok: false, kind: "not_published" });
    expect(methods).toEqual(["GET", "GET", "GET", "GET"]);
  });
});

describe("employer job boards", () => {
  const job = {
    id, title: "Software Engineer", location: "Bengaluru", employmentType: "FullTime",
    isListed: true, publishedAt: "2025-12-31T00:00:00Z", workplaceType: "Hybrid",
    jobUrl: `https://jobs.ashbyhq.com/sarvam/${id}`,
  };

  it("shows only listed, already published jobs with matching employer and posting URLs", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-01T00:00:00Z"));
    const jobs = [
      job, null, { ...job, isListed: false }, { ...job, publishedAt: "2999-01-01T00:00:00Z" },
      { ...job, jobUrl: "https://example.invalid" }, { ...job, jobUrl: job.jobUrl + "/other" },
      { ...job, jobUrl: job.jobUrl.replace("sarvam", "sardine") },
    ];
    vi.stubGlobal("fetch", vi.fn().mockResolvedValueOnce(Response.json({ jobs }))
      .mockRejectedValue(new Error("offline")));
    const result = await loadEmployerOpenings({ q: "Engineer", kind: "full_time", workMode: "hybrid" });
    expect(result.unavailable).toBe(true);
    expect(result.total).toBe(1);
    expect(result.items[0]).toMatchObject({ employer: "Sarvam", url: job.jobUrl });
    expect((await loadEmployerOpenings({ workMode: "remote" })).total).toBe(0);
    vi.advanceTimersByTime(60_001);
    expect((await loadEmployerOpenings({})).items).toEqual([]);
  });

  it("never substitutes invented openings when all boards fail", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
    expect(await loadEmployerOpenings({})).toMatchObject({ items: [], total: 0, unavailable: true });
  });

  it("mixes companies within recency groups and respects dates, titles and locations", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-01T00:00:00Z"));
    function post(slug: string, id: number, date: string, title = "Backend Engineer") {
      return {
        id, title, first_published: date, updated_at: "2025-12-31T20:00:00Z",
        location: { name: "Bangalore, IND" },
        absolute_url: `https://job-boards.greenhouse.io/${slug}/jobs/${id}`,
      };
    }
    const gitlab = [
      post("gitlab", 1, "2025-12-31T23:00:00Z"),
      post("gitlab", 2, "2025-12-31T22:00:00Z"),
      post("gitlab", 3, "2025-12-26T00:00:00Z", "Full-Stack Engineer"),
      post("gitlab", 4, "2025-12-02T00:00:00Z", "Software Engineering Intern"),
      post("gitlab", 5, "2025-12-01T23:59:59Z"),
      post("gitlab", 6, "2026-01-01T00:00:01Z"),
      post("gitlab", 7, "2025-12-31T11:30:00Z", "Sales Manager, Developer Platform"),
      { ...post("gitlab", 8, "2025-12-31T17:00:00Z"), application_deadline: "2025-12-31T23:00:00Z" },
      { ...post("gitlab", 9, "2025-12-31T17:00:00Z"), absolute_url: "https://example.invalid" },
    ];
    const twilio = [post("twilio", 10, "2025-12-31T21:00:00Z", "Software Developer")];
    vi.stubGlobal("fetch", async (url: string) => Response.json({
      jobs: url.endsWith("/gitlab/jobs") ? gitlab : url.endsWith("/twilio/jobs") ? twilio : [],
    }));
    const result = await loadEmployerOpenings({ location: "India" });
    expect(result).toMatchObject({ total: 5, companyCount: 2, unavailable: false });
    expect(result.items.map((j) => j.url.split("/").at(-1))).toEqual(["1", "10", "2", "3", "4"]);
    expect(result.items[0]).toMatchObject({ dateLabel: "First published", kind: null, workMode: null });
    expect((await loadEmployerOpenings({ days: 1 })).total).toBe(3);
    expect((await loadEmployerOpenings({ days: 7, location: "Bengaluru" })).total).toBe(4);
    expect((await loadEmployerOpenings({ allRoles: true })).total).toBe(6);
    expect((await loadEmployerOpenings({ kind: "internship" })).total).toBe(1);
    vi.advanceTimersByTime(60_001);
  });
});
