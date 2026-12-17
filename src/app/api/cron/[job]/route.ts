import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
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

  const supabase = await createServerSupabaseClient();
  const result = await runScheduledJob(supabase, job as ScheduledJobName);
  if (!result.ok) {
    return NextResponse.json({ ok: false, code: result.code }, { status: 409 });
  }

  return NextResponse.json({ ok: true, job, processedCount: result.processedCount });
}
