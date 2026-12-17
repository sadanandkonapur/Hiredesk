import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { AnalyticsEventInput, ScheduledJobName } from "@/lib/validations/analytics";

export async function recordAnalyticsEvent(
  supabase: SupabaseClient,
  actorId: string | null,
  input: AnalyticsEventInput,
): Promise<void> {
  await supabase.from("analytics_events").insert({
    actor_id: actorId,
    event_name: input.eventName,
    entity_type: input.entityType,
    entity_id: input.entityId ?? null,
    properties: input.properties,
  });
}

export async function runScheduledJob(
  supabase: SupabaseClient,
  jobName: ScheduledJobName,
): Promise<{ ok: true; processedCount: number } | { ok: false; code: string }> {
  // Acquire job lock via unique partial index on (job_name) where status = 'running'
  const { data: run, error: lockErr } = await supabase
    .from("job_runs")
    .insert({ job_name: jobName, status: "running", processed_count: 0 })
    .select("id")
    .single();

  if (lockErr || !run) {
    return { ok: false, code: "already_running_or_lock_failed" };
  }

  let processedCount = 0;
  try {
    const nowIso = new Date().toISOString();

    if (jobName === "deadline_closure") {
      const { data } = await supabase
        .from("opportunities")
        .update({ status: "closed" })
        .eq("status", "published")
        .lt("deadline", nowIso)
        .select("id");
      processedCount = data?.length ?? 0;
    } else if (jobName === "expired_invitations") {
      const { data } = await supabase
        .from("organization_invitations")
        .update({ revoked_at: nowIso })
        .is("accepted_at", null)
        .is("revoked_at", null)
        .lt("expires_at", nowIso)
        .select("id");
      processedCount = data?.length ?? 0;
    } else if (jobName === "retention_cleanup") {
      const cutoff = new Date(Date.now() - 90 * 86_400_000).toISOString();
      const { data } = await supabase
        .from("analytics_events")
        .delete()
        .lt("occurred_at", cutoff)
        .select("id");
      processedCount = data?.length ?? 0;
    }

    await supabase
      .from("job_runs")
      .update({
        status: "completed",
        processed_count: processedCount,
        finished_at: new Date().toISOString(),
      })
      .eq("id", run.id);

    return { ok: true, processedCount };
  } catch {
    await supabase
      .from("job_runs")
      .update({
        status: "failed",
        error_code: "execution_error",
        finished_at: new Date().toISOString(),
      })
      .eq("id", run.id);

    return { ok: false, code: "execution_error" };
  }
}
