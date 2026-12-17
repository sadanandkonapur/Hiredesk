# HireDesk — Operational Runbook

## 1. Failed Background Jobs (`/api/cron/[job]`)
1. Inspect `public.job_runs` where `status = 'failed'` or `status = 'running'` for more than 15 minutes.
2. Check `error_code` (never contains PII).
3. If a job is stuck in `running` after a crash, update its row to `status = 'failed', finished_at = now(), error_code = 'manual_unlock'` to release `idx_job_runs_active_lock`.
4. Re-trigger the job with `POST /api/cron/<job>` and `Authorization: Bearer <CRON_SECRET>`. All jobs are idempotent.

## 2. Provider Outages (Supabase / LLM / Email)
- **Supabase outage:** `/api/health` remains up; database-backed pages show error/empty states without leaking stack traces. Monitor Supabase status page.
- **LLM provider outage / missing `LLM_API_KEY`:** AI features degrade gracefully (Phase 5 Career Twin and Phase 7 AI explanations show "not configured" while deterministic breakdowns continue to work).
- **Email provider outage:** Organization invitations fall back to copy-link tokens; in-app notifications remain functional.

## 3. Auth & Security Incidents
1. Rotate `SUPABASE_SERVICE_ROLE_KEY`, `CRON_SECRET`, and `LLM_API_KEY` immediately in Vercel environment variables.
2. Review `public.audit_logs` for the affected `actor_id` or `entity_id`.
3. Suspend compromised accounts via `/admin/moderation` or Supabase Auth dashboard.

## 4. Data Deletion Requests (DPDP / User Rights)
1. Users can self-serve export and deletion from their account privacy settings (Phase 3.6).
2. For support-assisted requests, verify identity out-of-band, trigger deletion, and confirm `public.purge_expired_deleted_applications()` has run.

## 5. Rollback Procedure
- **Application:** Promote the previous known-good deployment in Vercel Dashboard → Deployments.
- **Database migrations:** Forward-only migrations are preferred. Never drop data-bearing columns without a backup/PITR snapshot verified in Supabase first.
