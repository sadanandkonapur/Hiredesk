# Phase 9 — Analytics and Automation

**Status:** Approved and implemented (9.1–9.7), untested live: database checks, RLS tests, and browser checks are blocked until the Supabase development project exists. Full report in `DEVELOPMENT_LOG.md`.

## Goal

Individuals and recruiters see accurate analytics derived from real events. Notifications cover the full lifecycle. Scheduled and background jobs run reliably with monitoring, idempotency, and retries.

## Sub-gates

### 9.1 Event model
- Table: `analytics_events` (id, actor_id nullable, event_name, entity_type, entity_id, occurred_at, properties jsonb with an allowlisted schema). No personal content in properties.
- Events recorded server-side for: opportunity viewed (authenticated), application submitted, status changed, interview scheduled, profile published, report filed.
- Anonymous view counts are not collected in v1. Decision recorded.
- Retention: events older than the configured period are aggregated and then deleted. Period documented in `SECURITY.md`.

### 9.2 Individual analytics
- Profile completion over time (from snapshots taken daily by a job, not recalculated retroactively).
- Application activity by status and week, with date filter.
- Portfolio activity: evidence added, public views only if counted under 9.1.
- Empty ranges show empty states. No smoothing or invented points.

### 9.3 Recruiter analytics
- Hiring funnel: counts by stage per job and per organization over a date range.
- Applications over time.
- Job performance: applications, shortlisted, interviews, hires per job.
- Recruiter workload from `application_events`.
- Time-to-stage metrics computed from event timestamps, with minimum sample size rule. Below the rule, show "not enough data".

### 9.4 Charts
- Recharts for trend and funnel charts. Accessible: each chart has a data table alternative and a text summary.
- Date range filter stored in the URL.
- Export of analytics as CSV for the organization, limited to aggregates. No candidate-level exports.

### 9.5 Notifications completion
- Email notifications through the configured provider, opt-in per category, with an unsubscribe link.
- Notification preferences page.
- Digest batching for recruiters with many applications.
- Templates are plain text and HTML with escaped values. No user content rendered without escaping.

### 9.6 Scheduled tasks and background processing
- Job runner choice recorded as a decision: Supabase cron (pg_cron) for scheduling and an HTTP route protected by a secret for execution, or a platform scheduler on Vercel. Choose after verifying current platform support. Record the choice in `DEVELOPMENT_LOG.md`.
- Jobs: daily profile snapshot, expired invitation cleanup, deadline closure of opportunities, notification digest, retention cleanup, AI queue processing.
- Each job is idempotent, logs start, end, count, and errors without personal data, and can be re-run safely.
- Job locks prevent overlapping runs.

### 9.7 Operational monitoring
- Structured logs with request IDs. Redaction rules for personal data.
- Error tracking provider chosen and configured in Phase 10 or here, with a decision record. No tracking scripts added before consent rules are reflected in the product.
- Health endpoint returning no sensitive data.
- Dashboard or runbook for failed background jobs.

## Out of scope

- Third-party product analytics that track individuals without consent.
- Predictive models for hiring outcomes. Not built. Not part of the product scope.

## Done criteria

- Analytics values match a manual count against seeded data in tests.
- Empty datasets render empty states on every chart.
- Background jobs can be run twice with the same result. Tested.
- Email sends only to opted-in recipients. Tested.
- Retention cleanup deletes what the policy says and nothing else. Tested on fixtures.
- Playwright: recruiter sees funnel counts that match the actions performed in the test.
