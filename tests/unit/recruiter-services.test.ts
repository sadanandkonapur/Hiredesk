import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ admin: vi.fn(), audit: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/admin", () => ({ createAdminSupabaseClient: mocks.admin }));
vi.mock("@/services/audit", () => ({ recordAuditEvent: mocks.audit }));

import { scheduleInterview } from "@/services/interviews";
import { bulkUpdateApplicationStatus, loadJobPipeline } from "@/services/recruiter-pipeline";
import { loadJobTalentComparison } from "@/services/talent-discovery";

const ORG = "77777777-7777-4777-8777-777777777777";
const JOB = "88888888-8888-4888-8888-888888888888";
const APP = "22222222-2222-4222-8222-222222222222";
const APPLICANT = "11111111-1111-4111-8111-111111111111";

/** Fake client: returns fixed rows per table, and rejects selects on columns the table lacks. */
function fakeClient(tables: Record<string, unknown>, inserts: Record<string, unknown[]> = {}) {
  return {
    from(table: string) {
      const data = tables[table] ?? null;
      let result: { data: unknown; error: unknown } = { data, error: null };
      const one = () =>
        Promise.resolve({ ...result, data: Array.isArray(result.data) ? result.data[0] : result.data });
      const q: Record<string, unknown> = {
        select(columns: string) {
          if (table === "applications" && /\buser_id\b/.test(columns)) {
            result = { data: null, error: { code: "42703" } };
          }
          return q;
        },
        insert(row: unknown) {
          (inserts[table] ??= []).push(row);
          return q;
        },
        maybeSingle: one,
        single: one,
        then: (ok: (v: unknown) => unknown) => Promise.resolve(result).then(ok),
      };
      for (const m of ["eq", "neq", "in", "order", "limit", "update"]) q[m] = () => q;
      return q;
    },
  } as never;
}

const application = {
  id: APP,
  applicant_id: APPLICANT,
  status: "submitted",
  submitted_at: "2026-12-20T00:00:00Z",
  updated_at: "2026-12-20T00:00:00Z",
  opportunities: { title: "Backend Engineer", organization_id: ORG },
};

describe("recruiter services use the applications schema", () => {
  let adminInserts: Record<string, unknown[]>;
  beforeEach(() => {
    adminInserts = {};
    mocks.admin.mockReturnValue(
      fakeClient(
        {
          profiles: { full_name: "Asha" },
          candidate_skills: [{ custom_name: "PostgreSQL", skills: null }],
          evidence: [],
        },
        adminInserts,
      ),
    );
  });

  it("loads the pipeline for a job", async () => {
    const res = await loadJobPipeline(
      fakeClient({
        opportunities: { id: JOB, title: "Backend Engineer", status: "published" },
        applications: [application],
      }),
      ORG,
      JOB,
    );
    expect(res?.applications[0]?.applicant_id).toBe(APPLICANT);
  });

  it("notifies applicants of bulk changes through the service client", async () => {
    const sessionInserts: Record<string, unknown[]> = {};
    const res = await bulkUpdateApplicationStatus(
      fakeClient(
        { organization_members: { role: "recruiter" }, applications: [application] },
        sessionInserts,
      ),
      "actor",
      { organizationId: ORG, applicationIds: [APP], status: "under_review" },
    );
    expect(res).toEqual({ ok: true, updatedCount: 1 });
    expect(sessionInserts.notifications).toBeUndefined();
    expect(adminInserts.notifications?.[0]).toEqual([
      expect.objectContaining({
        recipient_id: APPLICANT,
        type: "application_status_changed",
        body: "Your application for Backend Engineer is now under review.",
      }),
    ]);
  });

  it.each([
    ["https://meet.example.com/abc", "https://meet.example.com/abc"],
    ["x".repeat(500), "Contact the recruiter"],
  ])("schedules an interview and sends the applicant its details", async (place, expected) => {
    const res = await scheduleInterview(
      fakeClient({
        organization_members: { role: "recruiter" },
        interviews: [{ id: "i1", scheduled_at: "2027-01-01T00:00:00Z", duration_minutes: 45, interviewer_ids: [] }],
        applications: [application],
      }),
      "actor",
      {
        organizationId: ORG,
        applicationId: APP,
        scheduledAtUtc: "2027-01-05T09:00:00.000Z",
        durationMinutes: 45,
        format: "video",
        locationOrLink: place,
        interviewerIds: [],
      },
    );
    expect(res.ok).toBe(true);
    const sent = adminInserts.notifications?.[0] as { recipient_id: string; body: string };
    expect(sent.recipient_id).toBe(APPLICANT);
    expect(sent.body).toContain(expected);
    expect(sent.body.length).toBeLessThanOrEqual(500);
  });

  it("compares applicants on their name and skills, including custom skills", async () => {
    const res = await loadJobTalentComparison(
      fakeClient({
        opportunities: { id: JOB, title: "Backend Engineer" },
        job_requirements: [
          { id: "r1", label: "PostgreSQL", importance: "must_have", ambiguous: false, confirmed: true },
        ],
        applications: [application],
      }),
      ORG,
      JOB,
    );
    expect(res?.candidates[0]?.candidateName).toBe("Asha");
    expect(res?.candidates[0]?.match.breakdown[0]?.status).toBe("partially_met");
  });
});

describe("candidate discovery fix migration", () => {
  const read = (p: string) => readFileSync(resolve(process.cwd(), p), "utf8");
  const sql = read("supabase/migrations/20261229100000_fix_candidate_discovery.sql");

  it("reads only settings columns that exist", () => {
    const table = read("supabase/migrations/20261211120000_public_portfolio.sql");
    for (const [, column] of sql.matchAll(/\bps\.([a-z_]+)/g)) {
      expect(table).toMatch(new RegExp(`^  ${column} `, "m"));
    }
    expect(sql).not.toMatch(/preferred_work_mode/);
  });

  it("keeps opt-in, membership and access limits", () => {
    expect(sql).toMatch(/ps\.discoverable_for_recruiters = true/);
    expect(sql).toMatch(/om\.status = 'active'/);
    expect(sql).toMatch(/set search_path = ''/);
    expect(sql).toMatch(/revoke all on function[\s\S]*from public, anon/);
  });

  it("links to the public portfolio route", () => {
    expect(read("src/app/(recruiter)/recruiter/discovery/page.tsx")).toContain("`/p/${");
  });
});
