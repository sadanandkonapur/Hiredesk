import { NextResponse } from "next/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { SCHEDULED_JOB_NAMES, type ScheduledJobName } from "@/lib/validations/analytics";
import { runScheduledJob } from "@/services/analytics-events";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  context: { params: Promise<{ job: string }> },
) {
  const secret = process.env.CRON_SECRET?.trim();
  const authHeader = request.headers.get("authorization");
  if (!secret || authHeader !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { job } = await context.params;
  if (!SCHEDULED_JOB_NAMES.includes(job as ScheduledJobName)) {
    return NextResponse.json({ error: "Unknown job" }, { status: 400 });
  }

  // Scheduled requests have no user session. Only construct the service client
  // after checking both the scheduler credential and the fixed list of jobs.
  const supabase = createAdminSupabaseClient();
  const result = await runScheduledJob(supabase, job as ScheduledJobName);
  if (!result.ok) {
    return NextResponse.json({ ok: false, code: result.code }, {
      status: result.code === "already_running" ? 409 : 500,
    });
  }

  return NextResponse.json({ ok: true, job, processedCount: result.processedCount });
}

// Vercel Cron uses GET. Manual invocations can still use POST.
export const GET = POST;
