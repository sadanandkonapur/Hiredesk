// @vitest-environment node
import { createClient } from "@supabase/supabase-js";
import { afterEach, describe, expect, it, vi } from "vitest";
import { GET, POST } from "@/app/api/cron/[job]/route";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { runScheduledJob } from "@/services/analytics-events";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/admin", () => ({ createAdminSupabaseClient: vi.fn() }));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.useRealTimers();
});

describe("scheduled cleanup", () => {
  it.each([GET, POST])("rejects unauthenticated or unknown jobs before creating an admin client", async (handler) => {
    vi.stubEnv("CRON_SECRET", "test-only");
    const url = "https://example.com/api/cron/retention_cleanup";
    const denied = await handler(new Request(url), { params: Promise.resolve({ job: "retention_cleanup" }) });
    expect(denied.status).toBe(401);
    const invalid = await handler(new Request(url, { headers: { authorization: "Bearer test-only" } }), {
      params: Promise.resolve({ job: "unknown" }),
    });
    expect(invalid.status).toBe(400);
    expect(createAdminSupabaseClient).not.toHaveBeenCalled();
  });

  function database(response: Response) {
    const send = vi.fn()
      .mockResolvedValueOnce(Response.json({ id: "run-id" }))
      .mockResolvedValueOnce(response)
      .mockResolvedValueOnce(Response.json({ id: "run-id" }));
    const db = createClient("https://example.invalid", "test-key", { global: { fetch: send } });
    return { db, send };
  }

  it("marks the run failed on a database error instead of reporting zero processed", async () => {
    const { db, send } = database(Response.json({ code: "42501" }, { status: 403 }));
    expect(await runScheduledJob(db, "expired_invitations")).toEqual({ ok: false, code: "execution_error" });
    expect(JSON.parse(send.mock.calls[2]?.[1].body)).toMatchObject({ status: "failed" });
  });

  it("keeps a listing open for its entire UTC deadline and counts all closed rows", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-21T23:59:59Z"));
    const { db, send } = database(new Response(null, {
      status: 204, headers: { "content-range": "*/1300" },
    }));
    expect(await runScheduledJob(db, "deadline_closure")).toEqual({ ok: true, processedCount: 1300 });
    expect(new URL(send.mock.calls[1]?.[0]).searchParams.get("deadline")).toBe("lt.2026-12-21");
  });

  it("runs the database purge for detached applications and counts both cleanup operations", async () => {
    const send = vi.fn()
      .mockResolvedValueOnce(Response.json({ id: "run-id" }))
      .mockResolvedValueOnce(new Response(null, { status: 204, headers: { "content-range": "*/4" } }))
      .mockResolvedValueOnce(Response.json(2))
      .mockResolvedValueOnce(Response.json({ id: "run-id" }));
    const db = createClient("https://example.invalid", "test-key", { global: { fetch: send } });
    expect(await runScheduledJob(db, "retention_cleanup")).toEqual({ ok: true, processedCount: 6 });
    expect(String(send.mock.calls[2]?.[0])).toContain("/rpc/purge_expired_deleted_applications");
  });
});
