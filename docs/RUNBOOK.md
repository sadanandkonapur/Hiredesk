# HireDesk — Operational Runbook

## Release checks

1. Select the production Supabase project and verify a backup before migration. Compare its migration history with `supabase/migrations` and apply only pending migrations in timestamp order. Include `20261221150000_latex_documents.sql`, `20261221160000_live_opportunities.sql` and `20261229100000_fix_candidate_discovery.sql`. Keep preview deployments on a separate test database.
2. Configure the hosting project with the Next.js preset, Node 24, `npm ci` and `npm run build`. Set the three `NEXT_PUBLIC_*` variables and the server-only service key from `.env.example`. Use one public HTTPS origin for `NEXT_PUBLIC_SITE_URL` and Supabase Auth's Site URL. Rebuild after changing public variables.
3. In Supabase Auth, allow the production origin's `/auth/callback?next=/onboarding` and `/auth/callback?next=/reset-password` URLs. Enable email signup and confirmation. Configure a verified sender through [custom SMTP](https://supabase.com/docs/guides/auth/auth-smtp) or a Send Email hook. Check rate limits and disable link tracking that rewrites one-time URLs.
4. In a protected release shell, run `npm run check:production`. Shell variables take precedence over `.env.local`. An optional temporary `SUPABASE_ACCESS_TOKEN` permits a read-only check of the hosted project's Auth configuration. Keep this management token out of the app and its deployment variables. Without it, manually verify the reported Auth checks in the dashboard.
5. Run `npm run lint`, `npm run typecheck`, `npm test`, `npm audit --omit=dev` and `npm run build`. Use a test project for any fixture-writing RLS and end-to-end tests. Review the privacy notice, providers, retention and contact information before inviting users.
6. Check the deployed `/api/health` endpoint, public job search and protected redirects. Use a non-team test inbox to confirm signup, follow the latest link in the same browser, complete onboarding, sign out, sign in and reset the password. Repeat with a recruiter and verify their workspace. Confirm the email links stay on the intended host.
7. Configure authenticated daily calls for `deadline_closure`, `expired_invitations` and `retention_cleanup` once retention is approved. Set a strong random `CRON_SECRET` on the scheduler and host. Vercel Cron uses GET with a bearer token. Monitor the recorded job results. Retention cleanup removes analytics older than 90 days and detached applications past their deletion date.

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
