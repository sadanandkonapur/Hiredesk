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
    return { ok: false, code: lockErr?.code === "23505" ? "already_running" : "lock_failed" };
  }

  let processedCount = 0;
  try {
    const nowIso = new Date().toISOString();

    if (jobName === "deadline_closure") {
      const { count } = await supabase
        .from("opportunities")
        .update({ status: "closed" }, { count: "exact" })
        .eq("status", "published")
        .lt("deadline", nowIso.slice(0, 10))
        .throwOnError();
      processedCount = count ?? 0;
    } else if (jobName === "expired_invitations") {
      const { count } = await supabase
        .from("organization_invitations")
        .update({ revoked_at: nowIso }, { count: "exact" })
        .is("accepted_at", null)
        .is("revoked_at", null)
        .lt("expires_at", nowIso)
        .throwOnError();
      processedCount = count ?? 0;
    } else if (jobName === "retention_cleanup") {
      const cutoff = new Date(Date.now() - 90 * 86_400_000).toISOString();
      const { count } = await supabase
        .from("analytics_events")
        .delete({ count: "exact" })
        .lt("occurred_at", cutoff)
        .throwOnError();
      const { data: purged } = await supabase.rpc("purge_expired_deleted_applications").throwOnError();
      processedCount = (count ?? 0) + purged;
    }

    await supabase
      .from("job_runs")
      .update({
        status: "completed",
        processed_count: processedCount,
        finished_at: new Date().toISOString(),
      })
      .eq("id", run.id)
      .select("id")
      .single()
      .throwOnError();

    return { ok: true, processedCount };
  } catch {
    const { error } = await supabase
      .from("job_runs")
      .update({
        status: "failed",
        error_code: "execution_error",
        finished_at: new Date().toISOString(),
      })
      .eq("id", run.id);

    return { ok: false, code: error ? "lock_release_failed" : "execution_error" };
  }
}
