# HireDesk — Development Log

Newest entries at the top. Each entry records what changed, why, the checks run, and the result. Decisions that change the stack or architecture also go in `DECISIONS` form inside the entry.

---

## 2026-12-17 — Fix privacy settings load and AI credit errors

**Summary**
- Privacy settings failed because the app selected `consents.consent_type`, but migration `0001` defines `consents.purpose`. Updated `privacy` service and UI to use `purpose`.
- AI Career Twin failed with a generic error because OpenAI returned `credit_balance_exhausted` / `insufficient_quota` for `LLM_API_KEY`. Provider now maps quota / invalid-key / rate-limit codes; runner shows an honest credits message. AI still needs billing credits on the OpenAI account to succeed.

**Checks**
- Consents query with `purpose` against live project — pass
- `vitest run tests/unit/ai-runner.test.ts` — 4 passed

---

## 2026-12-15 — Workspace shell and dashboard UI polish

**Summary**
- Rebuilt `WorkspaceShell` to match the design system app shell: navy brand header, left sidebar navigation at `lg+`, sheet-style Menu below `lg`, muted page background.
- Added `WorkspaceNav` (active route highlighting) and `StatCard`.
- Polished the individual dashboard: completion progress band, real-data stat tiles, numbered next steps with primary action, links to Career Twin and Skills (removed Phase placeholder dead cards).
- Login hardening from earlier in the session: `ensureProfileForAuthUser` backfills orphan auth users missing a `profiles` row.

**Checks**
- `tsc --noEmit` — pass
- Browser verify on `/dashboard` at ~1440px (sidebar + active Dashboard) and ~390px (Menu button) — pass

---

## 2026-12-11 — Phase 10: Testing and Production Launch (Hardening & Readiness)

**Summary**
- Added `Strict-Transport-Security` (`max-age=63072000; includeSubDomains; preload`) alongside `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, and `Permissions-Policy` in `next.config.ts`.
- Created `docs/RUNBOOK.md` covering failed background jobs, provider outages, auth/security incidents, DPDP data deletion requests, and Vercel/migration rollback procedures.
- Added `tests/unit/production-hardening.test.ts` verifying security headers and that every SQL migration creating tables enables Row Level Security.
- Ran full verification: TypeScript (`tsc --noEmit`), ESLint (`eslint .`), Vitest (`vitest run`), production build (`next build`), client bundle secret scan, and `npm audit --omit=dev`.
- **Remaining launch blockers (require external credentials/owners):** Supabase production project + applying migrations `0001`–`0017` + live RLS/Playwright runs, Vercel deployment + custom domain + env vars, third-party penetration test, and legal review of privacy notice/terms.

---

## 2026-12-11 — Phase 9: Analytics and Automation (9.1–9.7)

**DECISIONS**
- Scheduled job runner: secret-protected HTTP route (`/api/cron/[job]` with `Authorization: Bearer <CRON_SECRET>`) backed by a Postgres partial unique lock (`idx_job_runs_active_lock on job_runs(job_name) where status = 'running'`), compatible with both Vercel Cron and Supabase `pg_cron` + `pg_net`.
- Anonymous view counts are not collected in v1.

**Summary**
- Added migration `supabase/migrations/20261211230000_analytics_automation.sql` (`0017`) creating `analytics_events`, `profile_completion_snapshots`, `notification_preferences` (opt-in, default off), and `job_runs` with RLS enabled on all tables.
- Added `src/lib/validations/analytics.ts` (strict event allowlist, `MIN_TIME_TO_STAGE_SAMPLE = 5`, `computeTimeToStageHours`, aggregate-only `buildOrgAggregateCsv` with formula-injection protection, `escapeHtml`).
- Added `src/services/analytics-events.ts`, `/api/health` (no sensitive data), `/api/cron/[job]` (idempotent scheduled jobs), and `/settings/notifications`.
- Added `tests/unit/analytics-automation.test.ts`.

---

## 2026-12-11 — Phase 8: Community and Collaboration (8.1–8.8)

**Summary**
- Added migration `supabase/migrations/20261211220000_community_collaboration.sql` (`0016`) adding per-category discovery opt-in columns (`discoverable_collaborator`, `discoverable_mentor`, `discoverable_cofounder`, all default `false`) on `profile_settings`, plus `connections` (unordered-pair unique index, blocker-only visibility for `blocked`), `mentorship_requests`, `teams`, `team_members`, `team_invitations`, `communities`, `community_members`, and `reports` (reporter identity hidden from reported users) with RLS enabled on all tables.
- Added `src/lib/validations/community.ts` (Zod schemas + per-user report rate limiting), `src/services/community.ts`, and `src/features/community/actions.ts` (`createTeamAction`, `updateCommunityPrivacyAction`, `submitReportAction`, `reviewReportAsAdminAction`).
- Added `/community` (`src/app/(individual)/community/page.tsx`) and `/admin/moderation` (`src/app/admin/moderation/page.tsx`).
- Added `tests/unit/community.test.ts`.

---

## 2026-12-11 — Phase 7: AI Talent Discovery (7.1–7.7)

**Summary**
- Added migration `supabase/migrations/20261211210000_ai_talent_discovery.sql` (`0015`) creating `public.job_requirements` and `public.candidate_match_runs` with org-member-only RLS (never visible to candidates).
- Added `src/lib/validations/talent-discovery.ts`:
  - `FORBIDDEN_PROTECTED_ATTRIBUTES` and `containsProtectedAttribute` fairness scanner (7.7).
  - `evaluateDeterministicMatch` (7.1, 7.2, 7.5): evaluates ONLY confirmed requirements, preserves evidence verification labels, marks absent data as `unknown` (never `not_met`), and computes missing must-haves with suggested evidence types.
  - `validateExplanationClaims` (7.3): removes unsourced or protected-attribute claims and flags `flaggedForReview = true`.
  - `generateInterviewQuestions` (7.6) and `compareCandidatesSchema` (up to 4 candidates, 7.4).
- Added `src/services/talent-discovery.ts` and `/recruiter/orgs/[id]/jobs/[jobId]/matching` displaying side-by-side comparison sorted by confirmed must-have count, honest "not configured" notice when `LLM_API_KEY` is absent, and suggested interview questions.
- Added `tests/unit/talent-discovery.test.ts`.

---

## 2026-12-11 — Phase 6.8: Recruiter dashboard and analytics

**Summary**
- Added `src/services/recruiter-analytics.ts` with pure `computeRecruiterAnalytics` and query-backed `loadOrgAnalytics` (with `7d`, `30d`, `90d`, and all-time date filters).
- Overview metrics (`activeJobs`, `applicants`, `shortlisted`, `interviews`, `offers`, `hires`), job performance table (explicitly omitting any fake views column), and recruiter workload (derived strictly from `application_events`) all come from real queries with honest empty states.
- Added `/recruiter/orgs/[id]/analytics` (`src/app/(recruiter)/recruiter/orgs/[id]/analytics/page.tsx`).
- Added `tests/unit/recruiter-analytics.test.ts`.
- Phase 6 (6.1–6.8) is now implemented and statically/unit verified; live DB/RLS/browser verification remains pending Supabase configuration.

---

## 2026-12-11 — Phase 6.7: Interview scheduling

**Summary**
- Added migration `supabase/migrations/20261211200000_interviews.sql` (`0014`) creating `public.interviews` (org members + applicant read their own scheduled time/link) and `public.interview_feedback` (strictly org-member-only RLS; never visible to candidates).
- Added `src/lib/validations/interviews.ts` (`DEFAULT_TIMEZONE = "Asia/Kolkata"`, `scheduleInterviewSchema`, `addInterviewFeedbackSchema`, `hasTimeOverlap`, `formatInterviewTime`).
- Added `src/services/interviews.ts` (`loadApplicationInterviews`, `scheduleInterview` with non-blocking interviewer overlap warning and applicant notification, `addInterviewFeedback`) and `src/features/recruiter/interview-actions.ts`.
- Added `src/components/recruiter/candidate-interviews-section.tsx` wired into `/recruiter/orgs/[id]/applications/[appId]`.
- Added `tests/unit/interviews.test.ts`.

---

## 2026-12-11 — Phase 6.6: Candidate discovery

**Summary**
- Added migration `supabase/migrations/20261211190000_candidate_discovery.sql` (`0013`) creating `public.search_discoverable_candidates(...)` (`security definer`, `set search_path = ''`, granted only to `authenticated`, gated on active organization membership, strictly filtering `profile_settings.discoverable_by_recruiters = true`).
- Added `src/lib/validations/recruiter-discovery.ts` (`candidateDiscoveryQuerySchema.strict()` — rejects protected attributes) and `src/services/recruiter-discovery.ts` (sliding-window per-user rate limit, paginated summary search, and `recordDiscoveryProfileView` audit helper).
- Added `/recruiter/discovery` page (`src/app/(recruiter)/recruiter/discovery/page.tsx`) with skill, location, work mode, and evidence verification filters.
- Added `tests/unit/recruiter-discovery.test.ts`.

---

## 2026-12-11 — Phase 6.5: Shortlisting, notes, and pipeline

**Summary**
- Added migration `supabase/migrations/20261211180000_recruiter_notes_pipeline.sql` (`0012`) creating `public.recruiter_notes` with org-member-only RLS (candidates never have SELECT access).
- Added `src/lib/validations/recruiter-pipeline.ts`, `src/services/recruiter-pipeline.ts`, and `src/features/recruiter/pipeline-actions.ts`:
  - `loadJobPipeline` loads a job and its applications for the pipeline board.
  - `loadRecruiterNotes` and `addRecruiterNote` manage internal org-only notes and audit `recruiter.note_added` without storing note bodies in audit logs.
  - `bulkUpdateApplicationStatus` updates up to 50 non-withdrawn org applications with `application_events`, applicant `notifications`, and `application.bulk_status_updated` audit events.
- Added `src/components/recruiter/job-pipeline-board.tsx` and `/recruiter/orgs/[id]/jobs/[jobId]/pipeline` with per-status columns, Shortlist button, keyboard-accessible stage select, and bulk status update with explicit confirmation.
- Added `src/components/recruiter/candidate-notes-section.tsx` wired into `/recruiter/orgs/[id]/applications/[appId]`.
- Added `tests/unit/recruiter-pipeline.test.ts`.

---

## 2026-12-11 — Phase 6.4: Applications and candidate review

**Summary**
- Added migration `supabase/migrations/20261211170000_recruiter_applications.sql` (`0011`) adding org-member RLS policies on `applications` and `application_events` scoped strictly to opportunities belonging to the recruiter's organization.
- Added `src/lib/validations/recruiter-applications.ts`, `src/services/recruiter-applications.ts`, and `src/features/recruiter/application-actions.ts`:
  - `loadOrgApplications` lists applications for jobs belonging to the organization.
  - `loadCandidateApplicationReview` loads candidate profile, skills, projects, and proof-of-work evidence with honest `evidenceStatusLabel(...)`, creates a short-lived (120 s) signed resume URL when attached, and records a `recruiter.candidate_viewed` audit event on every view.
  - `updateApplicationStatusByRecruiter` enforces `owner`/`admin`/`recruiter` role, updates `applications.status`, appends an `application_events` row, creates a `notifications` row for the applicant, and records `application.status_updated`.
- Added `src/components/recruiter/org-applications-section.tsx` (wired into `/recruiter/orgs/[id]`) and `/recruiter/orgs/[id]/applications/[appId]` candidate review page.
- Added `tests/unit/recruiter-applications.test.ts`.

---

## 2026-12-11 — Phase 6.3: Job creation, editing, and publishing

**Status:** Code complete and statically verified. Live database, RLS, trigger, and browser checks are **blocked** until the Supabase development project is configured and migration `0010` is applied. Not complete per the phase done criteria. Awaiting review. Not committed to Git.

**Approval:** `APPROVE PHASE 6.3 — START NEXT PHASE` was received. Sub-gate 6.4 and later are not started.

**Scope built**
- Migration `supabase/migrations/20261211160000_org_jobs.sql` (not applied): foreign key `opportunities.organization_id → organizations(id) on delete restrict`, database trigger `opportunities_publish_requires_verified_org` enforcing decision D3 (only verified organizations can publish jobs), org-scoped RLS policies for `opportunities` and `opportunity_skills`, and no `delete` grant on `opportunities` for `authenticated` (close instead to preserve applications).
- Validation, services, and actions: `src/lib/validations/recruiter-jobs.ts`, `src/services/recruiter-jobs.ts`, `src/features/recruiter/job-actions.ts` (`saveOrgJobAction`, `publishOrgJobAction`, `closeOrgJobAction`, and `approveOrganizationAdminAction` guarded by `requireAccess("admin")`).
- UI: `OrgJobsSection` on `/recruiter/orgs/[id]` (create draft, two-step Publish confirmation disabled until org is verified, two-step Close confirmation) and `OrgApprovalQueue` on `/admin` for platform admins to approve unverified organizations.

**Checks run (real results, this session)**
| Check | Command | Result |
| --- | --- | --- |
| TypeScript | `tsc --noEmit` | Exit 0 |
| ESLint | `eslint .` | Exit 0 |
| Unit tests | `vitest run` | 42 files, 302 tests, all pass (adds `recruiter-jobs.test.ts`, `migration-0010-static.test.ts`) |
| Production build | `next build` | Exit 0. `/recruiter/orgs/[id]` and `/admin` are dynamic (`ƒ`). |
| Client bundle secret scan | search `.next/static` for `SUPABASE_SERVICE_ROLE`, `service_role`, `sb_secret`, `LLM_API_KEY` | 37 JS files scanned, 0 hits |

**Not run (blocked on Supabase)**
- Live RLS and trigger tests for verified-org publishing and admin approval.
- Browser verification of `/recruiter/orgs/[id]` and `/admin` at 375, 768, and 1280 px.

**Documentation updated:** `docs/API.md`, `docs/PHASE_06_RECRUITER_WORKSPACE.md`, `docs/DEVELOPMENT_LOG.md`, `README.md`.

**Next step:** Send `APPROVE PHASE 6.4 — START NEXT PHASE` only when ready to start Applications and candidate review.

---

## 2026-12-11 — Phase 6.2: Company profile and team management

**Status:** Code complete and statically verified. Live database, RLS, and browser checks are **blocked** until the Supabase development project is configured. Not complete per the phase done criteria. Awaiting review. Not committed to Git.

**Approval:** `APPROVE PHASE 6.2 — START NEXT PHASE` was received. Sub-gate 6.3 and later are not started.

**Scope built**
- Permission matrix and Zod schemas in `src/lib/validations/organizations.ts`: `canEditOrgProfile`, `canChangeMemberRole`, `canRemoveMember`, `canRevokeInvitation`, plus schemas for profile editing, role updates, member removal, and invitation revocation.
- Service & actions in `src/services/organizations.ts` and `src/features/organizations/actions.ts`: `updateOrganizationProfileAction`, `changeMemberRoleAction`, `removeMemberAction`, and `revokeInvitationAction`. Every action enforces the permission matrix on the server in addition to RLS and writes an audit event.
- UI: `/recruiter/orgs/[id]` (`src/app/(recruiter)/recruiter/orgs/[id]/page.tsx`, `src/components/recruiter/org-team-section.tsx`) linked from `/recruiter` with company profile editing, member list + role select + two-step remove confirmation, and invitations list + two-step revoke confirmation.

**Checks run (real results, this session)**
| Check | Command | Result |
| --- | --- | --- |
| TypeScript | `tsc --noEmit` | Exit 0 |
| ESLint | `eslint .` | Exit 0 |
| Unit tests | `vitest run` | 40 files, 299 tests, all pass (adds `org-permissions.test.ts` testing every role against every action) |
| Production build | `next build` | Exit 0. `/recruiter/orgs/[id]` is dynamic (`ƒ`). |
| Client bundle secret scan | search `.next/static` for `SUPABASE_SERVICE_ROLE`, `service_role`, `sb_secret`, `LLM_API_KEY` | 36 JS files scanned, 0 hits |

**Not run (blocked on Supabase)**
- Live RLS tests and browser verification of `/recruiter/orgs/[id]` at 375, 768, and 1280 px.

**Documentation updated:** `docs/API.md`, `docs/PHASE_06_RECRUITER_WORKSPACE.md`, `docs/DEVELOPMENT_LOG.md`, `README.md`.

**Next step:** Send `APPROVE PHASE 6.3 — START NEXT PHASE` only when ready to start Job creation, editing, and publishing.

---

## 2026-12-11 — Phase 6.1: Organization and membership

**Status:** Code complete and statically verified. Live database, RLS, trigger, and browser checks are **blocked** until the Supabase development project is configured and migration `0009` is applied. Not complete per the phase done criteria. Awaiting review. Not committed to Git.

**Approval:** `APPROVE PHASE 6.1 — START NEXT PHASE` was received. Sub-gate 6.2 and later are not started.

**Scope built**
- Migration `supabase/migrations/20261211150000_organizations.sql` (not applied):
  - `organizations` (id, name, unique lowercase slug, website, description, logo_path, `verification_status` default `'unverified'` and not updatable by `authenticated`, created_by, timestamps).
  - `organization_members` (organization_id, user_id, role `owner`/`admin`/`recruiter`/`viewer`, status, joined_at, unique pair) with deferred constraint trigger `org_must_have_owner` preventing removal/demotion of the last active owner.
  - `organization_invitations` (organization_id, email, role `admin`/`recruiter`/`viewer`, unique SHA-256 `token_hash`, expires_at, accepted_at, revoked_at, invited_by).
  - `security definer` membership helpers `is_org_member` and `has_org_role` with `set search_path = ''`, and RLS enabled on all three tables with explicit `to authenticated` policies.
- Validation, service, and server actions: `src/lib/validations/organizations.ts`, `src/services/organizations.ts`, `src/features/organizations/actions.ts` (company registration, hashed single-use 7-day invitation token, verified-email match on acceptance, audit logging without tokens or emails).
- UI: `/recruiter` (`src/app/(recruiter)/recruiter/page.tsx`, `src/components/recruiter/organizations-section.tsx`) showing user's organizations, registration form, teammate invitation form (for owners/admins), and accept-invitation form.

**Checks run (real results, this session)**
| Check | Command | Result |
| --- | --- | --- |
| TypeScript | `tsc --noEmit` | Exit 0 |
| ESLint | `eslint .` | Exit 0 |
| Unit tests | `vitest run` | 39 files, 296 tests, all pass (adds `organizations-validation.test.ts`, `organizations-actions.test.ts`, `migration-0009-static.test.ts`) |
| Production build | `next build` | Exit 0. `/recruiter` is dynamic (`ƒ`). |
| Client bundle secret scan | search `.next/static` for `SUPABASE_SERVICE_ROLE`, `service_role`, `sb_secret`, `LLM_API_KEY` | 35 JS files scanned, 0 hits |

**Not run (blocked on Supabase)**
- Live RLS tests for organization isolation and `org_must_have_owner` trigger.
- Browser verification of `/recruiter` at 375, 768, and 1280 px.

**Known issues and limitations**
- Company email domain verification is not enforced automatically in this phase (stated limitation).
- No live verification of Phase 6.1 database, RLS, or browser behavior.

**Documentation updated:** `docs/API.md`, `docs/PHASE_06_RECRUITER_WORKSPACE.md`, `docs/DEVELOPMENT_LOG.md`, `README.md`.

**Next step:** Configure Supabase (migrations `0001`–`0009`) to run live RLS and E2E checks. Send `APPROVE PHASE 6.2 — START NEXT PHASE` only when ready to start Company profile and team management.

---

## 2026-12-11 — Phase 5: AI Career Twin

**Status:** Code complete and statically verified. Live database, RLS, LLM provider (`LLM_API_KEY`), and browser checks are **blocked** until Supabase and an LLM provider key are configured. Not complete per the phase done criteria. Awaiting review. Not committed to Git.

**Approval:** `APPROVE PHASE 5 — START NEXT PHASE` was received. Phase 6 is not started.

**Scope built**
- Migration `supabase/migrations/20261211140000_ai_career_twin.sql` (not applied): `ai_runs` (with partial unique in-flight index on `(user_id, feature, input_hash)` and read-only authenticated access), `ai_suggestions`, `career_plans`, `career_plan_steps`, and `recommendations`. RLS enabled on all five tables with explicit `to authenticated` owner-only policies.
- Pure AI contracts in `src/lib/ai/`:
  - `schemas.ts`: strict Zod output schemas for all features (strips unknown fields; resume improvement requires non-empty `source_fact`).
  - `prompts.ts`: versioned `PROMPT_REGISTRY` with `<untrusted_data>` delimiters and zero sensitive attributes.
  - `ranking.ts`: deterministic rule-based opportunity matcher (`rankOpportunitiesByRules`) producing `matchedRules` and `unmatchedRules`.
- Server-only AI runner in `src/services/ai/`: `provider.ts` (`OpenAiCompatibleProvider` with 25 s timeout and 1 retry; returns `unavailable` with zero network calls when `LLM_API_KEY` is unset) and `runner.ts` (`runAiFeature` with input hashing, duplicate run reuse, unavailable persistence, and Zod validation).
- Server actions in `src/features/ai/actions.ts` and UI at `/career-twin` (`src/app/(individual)/career-twin/page.tsx`, `src/components/ai/career-twin-workspace.tsx`, added to individual workspace nav).

**Checks run (real results, this session)**
| Check | Command | Result |
| --- | --- | --- |
| TypeScript | `tsc --noEmit` | Exit 0 |
| ESLint | `eslint .` | Exit 0 |
| Unit tests | `vitest run` | 36 files, 287 tests, all pass (adds `ai-safety.test.ts`, `ai-runner.test.ts`, `migration-0008-static.test.ts`) |
| Production build | `next build` | Exit 0. `/career-twin` is dynamic (`ƒ`). |
| Client bundle secret scan | search `.next/static` for `SUPABASE_SERVICE_ROLE`, `service_role`, `sb_secret`, `LLM_API_KEY` | 34 JS files scanned, 0 hits |

**Not run (blocked on Supabase / LLM key)**
- Live RLS tests on AI tables (`npm run test:rls`).
- Live LLM provider calls and Playwright end-to-end confirmation flow.
- Browser verification of `/career-twin` at 375, 768, and 1280 px.

**Known issues and limitations**
- No application-level rate limiter on AI endpoints yet (recorded in `SECURITY.md`).
- No live verification of AI persistence or provider calls.

**Documentation updated:** `docs/API.md`, `docs/PHASE_05_AI_CAREER_TWIN.md`, `docs/PROJECT_PLAN.md`, `docs/DEVELOPMENT_LOG.md`, `README.md`.

**Next step:** Configure Supabase (migrations `0001`–`0008`) and optionally `LLM_API_KEY` to run live verification. Send `APPROVE PHASE 6 — START NEXT PHASE` (or `APPROVE PHASE 6.1 — START NEXT PHASE`) only when ready to start the Recruiter and company workspace.

---

## 2026-12-11 — Phase 4: Opportunity Radar

**Status:** Code complete and statically verified (4.1–4.7). Live database, RLS, `EXPLAIN` query plans, and browser checks are **blocked** until the Supabase development project is configured and migration `0007` is applied. Not complete per the phase done criteria. Awaiting review. Not committed to Git.

**Approval:** `APPROVE PHASE 4 — START NEXT PHASE` was received. Phase 5 is not started.

**Scope built**
- Migration `supabase/migrations/20261211130000_opportunities_applications.sql` (not applied):
  - `opportunities` with generated `search_vector` (`tsvector`), GIN full-text index, filter indexes (`status/published_at`, `kind`, `work_mode`, `deadline`), published-timestamp and experience-range check constraints, and 6 seeded sample listings (`is_sample = true`).
  - `opportunity_skills` (composite PK), `saved_opportunities` (unique pair), `applications` (partial unique index per applicant, resume path snapshot, `applications_only_published` trigger preventing inserts on draft/closed opportunities, `applications_detached_has_deletion_due` check), `application_events` (append-only), and `notifications`.
  - `public.purge_expired_deleted_applications()` (`security definer`, `set search_path = ''`, `service_role` only) for the 90-day purge of detached applications.
  - RLS enabled on all six tables with explicit policies.
- Account deletion update in `src/services/privacy.ts`: detaches applications (`applicant_id = null`, clears `cover_note`, `resume_id`, `resume_storage_path`, sets `deletion_due_at` 90 days out) before deleting the auth user.
- Validation, services, and actions: `src/lib/validations/opportunities.ts`, `src/services/opportunities.ts`, `src/services/applications.ts`, `src/features/opportunities/actions.ts` (idempotent apply, optimistic save/unsave, withdraw with event + notification, mark notification read).
- UI: `/opportunities` (URL-driven search & filters, pagination, Sample badge, clear filters, graceful unavailable state), `/opportunities/[id]` (detail, Save toggle, Apply form or Sign in link), `/applications` (applications timeline + two-step Withdraw + saved list), `/notifications` (in-app list + unread count + Mark read), and `/dashboard` updated with real Applications and Saved counts. Individual workspace nav updated with `Applications` and `Notifications`.

**Checks run (real results, this session)**
| Check | Command | Result |
| --- | --- | --- |
| TypeScript | `tsc --noEmit` | Exit 0 |
| ESLint | `eslint .` | Exit 0 |
| Unit tests | `vitest run` | 33 files, 278 tests, all pass (adds `opportunities-validation.test.ts`, `opportunities-actions.test.ts`, `migration-0007-static.test.ts`; updated `public-pages.test.tsx` for async `/opportunities`) |
| Production build | `next build` | Exit 0. `/opportunities`, `/opportunities/[id]`, `/applications`, `/notifications` are dynamic (`ƒ`). |
| Client bundle secret scan | search `.next/static` for `SUPABASE_SERVICE_ROLE`, `service_role`, `sb_secret` | 33 JS files scanned, 0 hits |

**Not run (blocked on Supabase)**
- `EXPLAIN` query plans on seeded opportunities.
- `tests/rls/opportunities.test.ts` (`npm run test:rls`) and `tests/e2e/opportunities.spec.ts` (`E2E_SUPABASE_READY=1`).
- Live account-deletion-with-application and 90-day purge function test.
- Browser checks at 375, 768, and 1280 px.

**Known issues and limitations**
- `purge_expired_deleted_applications()` runs manually until Phase 9 schedules it.
- No live verification of Phase 4 database, RLS, FTS, or browser workflows.

**Documentation updated:** `docs/API.md`, `docs/PHASE_04_OPPORTUNITY_RADAR.md`, `docs/PROJECT_PLAN.md`, `docs/DEVELOPMENT_LOG.md`, `README.md`.

**Next step:** Configure the Supabase development project and apply migrations `0001`–`0007` to run live RLS, `EXPLAIN`, and E2E checks. Send `APPROVE PHASE 5 — START NEXT PHASE` only when ready to start AI Career Twin.

---

## 2026-12-11 — Phase 3.7: Individual dashboard

**Status:** Code complete and statically verified. All Phase 3 sub-gates (3.1–3.7) are implemented and statically verified, but live database, RLS, storage and browser checks remain **blocked** until the Supabase development project is configured. Not complete per the phase done criteria. Awaiting review. Not committed to Git.

**Approval:** `APPROVE PHASE 3.7 — START NEXT PHASE` was received. Phase 4 is not started.

**Scope built**
- Pure summary helper `src/lib/dashboard/summary.ts`: computes profile completion percentage/counts, evidence counts by verification status (`verified`, `link_checked`, `unverified`), resume count and primary filename, portfolio status/handle, and recommended next steps derived only from missing stored data.
- Updated `/dashboard` (`src/app/(individual)/dashboard/page.tsx`): loads real profile, education, experience, evidence, resume, and portfolio data under the user's session; displays real summary cards and conditional next steps; renders explicit `"Available in Phase 4"` / `"Available in Phase 5"` placeholders for Applications, Interviews, and AI Career Twin with no fake numbers.

**Checks run (real results, this session)**
| Check | Command | Result |
| --- | --- | --- |
| TypeScript | `tsc --noEmit` | Exit 0 |
| ESLint | `eslint .` | Exit 0 |
| Unit tests | `vitest run` | 30 files, 272 tests, all pass (adds `dashboard-summary.test.ts`) |
| Production build | `next build` | Exit 0. `/dashboard` is dynamic (`ƒ`). |
| Client bundle secret scan | search `.next/static` for `SUPABASE_SERVICE_ROLE`, `service_role`, `sb_secret` | 29 JS files scanned, 0 hits |

**Not run (blocked on Supabase)**
- Live browser check of `/dashboard` at 375, 768 and 1280 px.
- All Phase 2 and Phase 3 live RLS, storage, and E2E checks (migrations 0001–0006 not applied).

**Documentation updated:** `docs/FEATURES.md`, `docs/PHASE_03_INDIVIDUAL_WORKSPACE.md`, `docs/PROJECT_PLAN.md`, `docs/DEVELOPMENT_LOG.md`, `README.md`.

**Next step:** Configure the Supabase development project (fill `.env.local`, apply migrations `0001`–`0006`, set Auth URLs), run `npm run test:rls` and `npm run test:e2e` with `E2E_SUPABASE_READY=1`, and verify Phase 2 and Phase 3 live. Send `APPROVE PHASE 4 — START NEXT PHASE` only when ready to start Opportunity Radar.

---

## 2026-12-11 — Phase 3.6: Privacy, export, and deletion

**Status:** Code complete and statically verified. Live database, storage deletion and browser checks are **blocked** (the Supabase development project is not configured). Not complete per the phase done criteria. Awaiting review. Not committed to Git.

**Approval:** `APPROVE PHASE 3.6 — START NEXT PHASE` was received. Sub-gate 3.7 is not started.

**Scope built**
- Validation in `src/lib/validations/privacy.ts`: visibility/discovery flags, consent withdrawal, and exact `"DELETE"` typed confirmation for account deletion.
- Service in `src/services/privacy.ts` (`server-only`): `loadPrivacySettings`, `savePrivacySettings`, `withdrawConsent`, `buildUserDataExport` (loads only the signed-in user's records and file list under RLS), and `deleteUserAccount` (removes owned objects from `profile-photos` and `resumes`, records a non-personal `account.deleted` audit event, and deletes the auth user via `admin.auth.admin.deleteUser`, cascading profile tables).
- Route Handler `GET /api/account/export` (`src/app/api/account/export/route.ts`): checks session (`401` if unauthenticated), generates JSON export attachment with `Cache-Control: no-store`, and logs `account.exported`.
- Server actions in `src/features/privacy/actions.ts`: `savePrivacySettingsAction`, `withdrawConsentAction`, `deleteAccountAction`.
- UI: `/settings` (`src/app/(individual)/settings/page.tsx`) and `src/components/privacy/privacy-settings-section.tsx` with visibility toggles, consent list with two-step withdrawal confirmation, JSON export download, and typed `DELETE` account deletion form. Individual workspace nav updated with `Settings`.

**Checks run (real results, this session)**
| Check | Command | Result |
| --- | --- | --- |
| TypeScript | `tsc --noEmit` | Exit 0 |
| ESLint | `eslint .` | Exit 0 |
| Unit tests | `vitest run` | 29 files, 270 tests, all pass (adds `privacy-validation.test.ts`, `privacy-actions.test.ts`) |
| Production build | `next build` | Exit 0. `/settings` and `/api/account/export` are dynamic (`ƒ`). |
| Client bundle secret scan | search `.next/static` for `SUPABASE_SERVICE_ROLE`, `service_role`, `sb_secret` | 29 JS files scanned, 0 hits |

**Not run (blocked on Supabase)**
- Live export and disposable-account deletion test against a Supabase project.
- Browser check of `/settings` at 375, 768 and 1280 px.

**Known issues and limitations**
- No live verification of export, consent withdrawal, or account deletion.
- Application detachment on account deletion arrives in Phase 4 when `applications` is built.

**Documentation updated:** `docs/API.md`, `docs/FEATURES.md`, `docs/PHASE_03_INDIVIDUAL_WORKSPACE.md`, `docs/PROJECT_PLAN.md`, `docs/DEVELOPMENT_LOG.md`, `README.md`.

**Next step:** Configure the Supabase development project to run live export and disposable-account deletion checks. Send `APPROVE PHASE 3.7 — START NEXT PHASE` only when ready to start the Individual dashboard.

---

## 2026-12-11 — Phase 3.5: Public portfolio and sharing

**Status:** Code complete and statically verified. Live database, RLS and browser checks are **blocked** (the Supabase development project is not configured; migration 0006 is not applied). Not complete per the phase done criteria. Awaiting review. Not committed to Git.

**Approval:** `APPROVE PHASE 3.5 — START NEXT PHASE` was received. Sub-gates 3.6 and 3.7 are not started.

**Scope built**
- Migration `supabase/migrations/20261211120000_public_portfolio.sql` (not applied): `profile_settings` table (`user_id` PK, unique lowercase `handle`, `public_profile` default false, per-section toggles `show_about`, `show_skills`, `show_projects`, `show_evidence`, discovery flags default false, `timezone` default `'Asia/Kolkata'`), owner-only RLS policies (`to authenticated`, no `anon` table access), and a restricted `security definer` Postgres function `public.get_public_portfolio(p_handle text)` with `set search_path = ''` that selects only explicit public columns and never returns email, phone, resumes, career goals, or private items.
- Validation in `src/lib/validations/portfolio.ts`: lowercase 3–40 char handle validation, reserved handle blocklist, and requirement that a handle is set before enabling `publicProfile`.
- Service & action in `src/services/portfolio.ts` and `src/features/portfolio/actions.ts`: owner-scoped settings load/save and `loadPublicPortfolioByHandle()` via the restricted RPC. Audit events log flags only.
- UI: `/portfolio` (`src/app/(individual)/portfolio/page.tsx`) with handle input, public toggle, per-section visibility controls, share link copy button, and "Preview as anonymous visitor" toggle; public route `/p/[handle]` (`src/app/p/[handle]/page.tsx`) rendering `PublicPortfolioView` (returns 404 when private or not found). Individual workspace nav updated with `Portfolio`.

**Checks run (real results, this session)**
| Check | Command | Result |
| --- | --- | --- |
| TypeScript | `tsc --noEmit` | Exit 0 |
| ESLint | `eslint .` | Exit 0 |
| Unit tests | `vitest run` | 27 files, 264 tests, all pass (adds `portfolio-validation.test.ts`, `portfolio-actions.test.ts`, `migration-0006-static.test.ts`) |
| Production build | `next build` | Exit 0. `/portfolio` and `/p/[handle]` are dynamic (`ƒ`). |
| Client bundle secret scan | search `.next/static` for `SUPABASE_SERVICE_ROLE`, `service_role`, `sb_secret` | 28 JS files scanned, 0 hits |

**Not run (blocked on Supabase)**
- `tests/rls/portfolio.test.ts` (`npm run test:rls`): needs a live project with migrations 0001–0006 applied.
- `tests/e2e/portfolio.spec.ts`: needs `E2E_SUPABASE_READY=1` and test user credentials.
- Anonymous browser check of `/p/[handle]` and `/portfolio` at 375, 768 and 1280 px.

**Errors and fixes during this sub-gate**
1. `tsc`: `ProfileDetails` uses camelCase (`fullName`, `githubUrl`, `portfolioUrl`) rather than snake_case. Fixed in `src/app/(individual)/portfolio/page.tsx`.

**Known issues and limitations**
- No live verification of Phase 3.5 database, RLS, RPC, or anonymous browser behavior.

**Documentation updated:** `docs/DATABASE_SCHEMA.md`, `docs/API.md`, `docs/FEATURES.md`, `docs/PHASE_03_INDIVIDUAL_WORKSPACE.md`, `docs/PROJECT_PLAN.md`, `docs/DEVELOPMENT_LOG.md`, `README.md`.

**Next step:** Configure the Supabase development project and apply migrations 0001–0006 to run live RLS and E2E checks. Send `APPROVE PHASE 3.6 — START NEXT PHASE` only when ready to start Privacy, export, and deletion.

---

## 2026-12-11 — Phase 3.4: Proof-of-Work Passport

**Status:** Code complete and statically verified. Live database, RLS and browser checks are **blocked** (the Supabase development project is not configured; migration 0005 is not applied). Not complete per the phase done criteria. Awaiting review. Not committed to Git.

**Approval:** `APPROVE PHASE 3.4 — START NEXT PHASE` was received. Sub-gate 3.5 and later are not started.

**Scope built**
- Migration `supabase/migrations/20261211110000_evidence.sql` (not applied): `evidence` table (`id`, `user_id`, `title`, `description`, `evidence_type`, `url`, `storage_path`, `occurred_on`, `source` = `'self_reported'`, `verification_status` default `'unverified'`, `verified_by`, `verified_at`, `visibility`, timestamps) with `evidence_has_url_or_file` and `evidence_verified_fields` check constraints; `evidence_skills` composite PK `(evidence_id, skill_id)`. RLS enabled on both tables with 7 explicit `to authenticated` owner-only policies. Authenticated users cannot update `user_id`, `source`, `verification_status`, `verified_by`, or `verified_at`, and inserts must have `verification_status = 'unverified'`.
- Validation and status labels in `src/lib/validations/evidence.ts`: `evidenceStatusLabel()` renders `"Your claim, unverified"` for unverified entries, `"Link checked (not verified)"` for link-checked entries, and `"Verified by ..."` only for verified entries.
- Data access in `src/services/evidence.ts` (`server-only`): owner-scoped list, detail, save (syncs `evidence_skills`), delete, plus `setEvidenceVerificationStatusServerOnly()` (service-role only, not exposed in any Server Action or UI).
- Server actions in `src/features/evidence/actions.ts`: `saveEvidenceAction` and `deleteEvidenceAction`. No UI path can set `verification_status`.
- UI: `/evidence` (`src/app/(individual)/evidence/page.tsx`) and `/evidence/[id]` (`src/app/(individual)/evidence/[id]/page.tsx`) with `src/components/evidence/evidence-section.tsx` (React Hook Form + `zodResolver`, skill tag picker, explicit unverified status badge, note that links are not automatically checked, two-step delete). Individual workspace nav updated with `Passport`.

**Checks run (real results, this session)**
| Check | Command | Result |
| --- | --- | --- |
| TypeScript | `tsc --noEmit` | Exit 0 |
| ESLint | `eslint .` | Exit 0 |
| Unit tests | `vitest run` | 24 files, 255 tests, all pass (adds `evidence-validation.test.ts`, `evidence-actions.test.ts`, `migration-0005-static.test.ts`) |
| Production build | `next build` | Exit 0. `/evidence` and `/evidence/[id]` are dynamic (`ƒ`). |
| Client bundle secret scan | search `.next/static` for `SUPABASE_SERVICE_ROLE`, `service_role`, `sb_secret` | 27 JS files scanned, 0 hits |

**Not run (blocked on Supabase)**
- `tests/rls/evidence.test.ts` (`npm run test:rls`): needs a live project with migrations 0001–0005 applied.
- `tests/e2e/evidence.spec.ts`: needs `E2E_SUPABASE_READY=1` and test user credentials.
- Browser check of `/evidence` and `/evidence/[id]` at 375, 768 and 1280 px: needs a signed-in session.

**Known issues and limitations**
- Link checking is out of scope in Phase 3.4; the UI states that links are stored as provided and not automatically checked.
- Verification workflow is out of scope until Phase 6; no UI path can set `verified` or `link_checked`.
- No live verification of Phase 3.4 database, RLS, or browser behavior.

**Documentation updated:** `docs/DATABASE_SCHEMA.md`, `docs/API.md`, `docs/FEATURES.md`, `docs/PHASE_03_INDIVIDUAL_WORKSPACE.md`, `docs/PROJECT_PLAN.md`, `docs/DEVELOPMENT_LOG.md`, `README.md`.

**Next step:** Configure the Supabase development project and apply migrations 0001–0005 to run live RLS and E2E checks. Send `APPROVE PHASE 3.5 — START NEXT PHASE` only when ready to start Public portfolio and sharing.

---

## 2026-12-11 — Phase 3.3: Resume management

**Status:** Code complete and statically verified. Live database, RLS, storage and browser checks are **blocked** (the Supabase development project is not configured; migration 0004 is not applied). Not complete per the phase done criteria. Awaiting review. Not committed to Git.

**Approval:** `APPROVE PHASE 3.3 — START NEXT PHASE` was received. Sub-gate 3.4 and later are not started.

**Scope built**
- Migration `supabase/migrations/20261211100000_resumes.sql` (not applied): `resumes` table (`id`, `user_id`, `storage_path` unique, `original_filename`, `mime_type`, `byte_size` <= 5 MiB, `sha256`, `is_primary`, `status` = `'stored'`, timestamps), partial unique index enforcing at most one primary resume per user, owner-only RLS policies (`to authenticated`), column-level update grants excluding `user_id` and `status`, private storage bucket `resumes` (5 MiB, PDF/DOCX), and four owner-only `storage.objects` policies.
- Byte-signature validation in `src/lib/resumes/file.ts`: checks `%PDF-` for PDF and `PK\x03\x04` + `[Content_Types].xml` + `word/` for DOCX; rejects executables (e.g. `MZ`) renamed to `.pdf` and plain ZIP archives. Sanitizes filenames and computes SHA-256 on the server.
- Data access in `src/services/resumes.ts` (`server-only`): owner-scoped queries, private storage upload/remove, and short-lived (120 s) signed download URLs.
- Server actions in `src/features/resumes/actions.ts`: `uploadResumeAction`, `replaceResumeAction`, `setPrimaryResumeAction`, `deleteResumeAction`, `getResumeDownloadUrlAction`. Audit events record codes, MIME type, and byte size only (no filename or resume text).
- UI: `/resumes` page (`src/app/(individual)/resumes/page.tsx`) and `src/components/resumes/resumes-section.tsx` with upload, list, set primary, replace, download (signed URL), and two-step delete confirmation. Individual workspace nav updated with `Resumes`.

**Checks run (real results, this session)**
| Check | Command | Result |
| --- | --- | --- |
| TypeScript | `tsc --noEmit` | Exit 0 |
| ESLint | `eslint .` | Exit 0 |
| Unit tests | `vitest run` | 21 files, 245 tests, all pass (adds `resume-file.test.ts`, `resume-actions.test.ts`, `migration-0004-static.test.ts`; covers accepted PDF, rejected executable renamed to `.pdf`, oversized file > 5 MiB, and anonymous upload attempt) |
| Production build | `next build` | Exit 0. `/resumes` is dynamic (`ƒ`). |
| Client bundle secret scan | search `.next/static` for `SUPABASE_SERVICE_ROLE`, `service_role`, `sb_secret` | 26 JS files scanned, 0 hits |

**Not run (blocked on Supabase)**
- `tests/rls/resumes.test.ts` (`npm run test:rls`): needs a live project with migrations 0001–0004 applied.
- `tests/e2e/resumes.spec.ts`: needs `E2E_SUPABASE_READY=1` and test user credentials.
- Browser check of `/resumes` at 375, 768 and 1280 px: needs a signed-in session.
- Storage bucket upload/download checks on the live project.

**Known issues and limitations**
- Malware scanning is not implemented. Recorded in `SECURITY.md` as a known limitation for Phase 10.
- No resume parsing in this sub-gate (Phase 5).
- No live verification of Phase 3.3 database, RLS, storage, or browser behavior.

**Documentation updated:** `docs/SECURITY.md`, `docs/DATABASE_SCHEMA.md`, `docs/API.md`, `docs/FEATURES.md`, `docs/PHASE_03_INDIVIDUAL_WORKSPACE.md`, `docs/PROJECT_PLAN.md`, `docs/DEVELOPMENT_LOG.md`, `README.md`.

**Next step:** Configure the Supabase development project and apply migrations 0001–0004 to run live RLS, storage, and E2E checks. Send `APPROVE PHASE 3.4 — START NEXT PHASE` only when ready to start Proof-of-Work Passport.

---

## 2026-12-11 — Phase 3.2: Skills and projects

**Status:** Code complete and statically verified. Live database, RLS and browser checks are **blocked** (the Supabase development project is not configured; migration 0003 is not applied). Not complete per the phase done criteria. Awaiting review. Not committed to Git.

**Approval:** `APPROVE PHASE 3.2 — START NEXT PHASE` was received. Sub-gate 3.3 and later are not started.

**Scope built**
- Migration `supabase/migrations/20261210140000_skills_projects.sql` (not applied): `skills` canonical catalog seeded with 40 skills (read-only for `authenticated`, no `anon` access); `candidate_skills` supporting either a catalog `skill_id` or a self-reported `custom_name` flagged `needs_normalization = true` with partial unique indexes per user; `soft_skills` stored separately as self-reported; `projects` with title, role, description, dates, `technologies` text[], `links` jsonb, and `visibility` (`private`/`public`). Every table has RLS enabled, explicit `to authenticated` policies, and column-level update grants excluding `user_id` and `source`.
- Shared Zod schemas in `src/lib/validations/skills-projects.ts`: catalog skill, custom skill, proficiency update, soft skill, project links (http/https only, max 5), technologies parser (comma-separated, max 15, deduplicated), and project date-order validation.
- Server data access in `src/services/skills-projects.ts` (`server-only`), running under the user's session and filtering by `user_id`.
- Server actions in `src/features/profile/skills-projects-actions.ts`: `addCatalogSkillAction`, `addCustomSkillAction`, `updateSkillProficiencyAction`, `deleteCandidateSkillAction`, `addSoftSkillAction`, `deleteSoftSkillAction`, `saveProjectAction`, `deleteProjectAction`. Audit events record codes/IDs only.
- UI: `/skills` page (`src/app/(individual)/skills/page.tsx`) with `skills-section.tsx` (searchable catalog picker, custom skill form, proficiency selector, two-step delete), `soft-skills-section.tsx`, and `projects-section.tsx` (React Hook Form + `zodResolver` + `useFieldArray` for links, two-step delete). Individual workspace nav updated with `Skills & Projects`.

**Checks run (real results, this session)**
| Check | Command | Result |
| --- | --- | --- |
| TypeScript | `tsc --noEmit` | Exit 0 |
| ESLint | `eslint .` | Exit 0 |
| Unit tests | `vitest run` | 18 files, 231 tests, all pass (adds `skills-projects-validation.test.ts`, `skills-projects-actions.test.ts`, `migration-0003-static.test.ts`) |
| Production build | `next build` | Exit 0. `/skills` is dynamic (`ƒ`). |
| Client bundle secret scan | search `.next/static` for `SUPABASE_SERVICE_ROLE`, `service_role`, `sb_secret` | 25 JS files scanned, 0 hits |

**Not run (blocked on Supabase)**
- `tests/rls/skills-projects.test.ts` (`npm run test:rls`): needs a live project with migrations 0001–0003 applied.
- `tests/e2e/skills-projects.spec.ts`: needs `E2E_SUPABASE_READY=1` and test user credentials.
- Browser check of `/skills` at 375, 768 and 1280 px: needs a signed-in session.

**Errors and fixes during this sub-gate**
1. `tsc`: `access.user.id` did not exist on `requireAccess("individual")` result; changed to `access.snapshot.userId`.
2. `tsc`: `recordAuditEvent` expects `entityType`/`entityId`, not `targetType`/`targetId`, and `entryIdSchema` expects `{ id }`. Fixed in `src/features/profile/skills-projects-actions.ts`.
3. `tsc`: `data[0].id` possibly undefined in `saveProject`. Guarded with `const updated = data?.[0]`.

**Known issues and limitations**
- No live verification of Phase 3.2 database, RLS, or browser behavior.
- Phase 2 and Phase 3.1 remain unverified against a live Supabase project.
- Public project visibility is stored now, but the public portfolio read path arrives in sub-gate 3.5.

**Documentation updated:** `docs/DATABASE_SCHEMA.md`, `docs/API.md`, `docs/FEATURES.md`, `docs/PHASE_03_INDIVIDUAL_WORKSPACE.md`, `docs/PROJECT_PLAN.md`, `docs/DEVELOPMENT_LOG.md`, `README.md`.

**Next step:** Configure the Supabase development project and apply migrations 0001–0003 to run live RLS and E2E checks. Send `APPROVE PHASE 3.3 — START NEXT PHASE` only when ready to start Resume management.

---

## 2026-12-10 — Phase 3.1: Profile core, education, work experience and photo

**Status:** Code complete and statically verified. Live database, RLS, storage and browser checks are **blocked** (the Supabase development project is not configured; migration 0002 is not applied). Not complete per the phase done criteria. Awaiting review. Not committed to Git.

**Approval:** `APPROVE PHASE 3 — START NEXT PHASE` was received, followed by `APPROVE PHASE 3.1 — START NEXT PHASE`. Sub-gate 3.2 and later are not started.

**Scope built**
- Migration `supabase/migrations/20261210130000_profile_core.sql` (not applied): new `profiles` columns (`about`, `location`, `preferred_locations`, `work_preferences`, `career_goals`, `github_url`, `portfolio_url`, `photo_path`); tables `educations` and `work_experiences` with owner foreign keys, date-order and current-role checks, and an `updated_at` trigger; column-level grants that exclude `user_id`; four owner-only RLS policies per table; private bucket `profile-photos` (2 MiB, JPEG/PNG/WebP) with four storage policies on `storage.objects`.
- Shared Zod schemas in `src/lib/validations/profile.ts` (used by the client forms and the server actions). A current role cannot have an end date. GitHub links must be `github.com`.
- Photo checks in `src/lib/profile/photo.ts`: the file type is read from the bytes (JPEG, PNG, WebP signatures), not from the browser's MIME type.
- Completion indicator in `src/lib/profile/completion.ts`: 10 rules, computed on the server.
- Data access in `src/services/profile.ts` (`server-only`). Every query runs under the user's session and filters by `user_id`. Photos use signed URLs with a 300 s lifetime.
- Server actions in `src/features/profile/actions.ts`: save and delete for profile details, education, work experience, plus photo upload and removal. Audit events store codes only.
- UI: `/profile` page (`src/app/(individual)/profile/page.tsx`), with `profile-details-form.tsx`, `photo-form.tsx`, `education-section.tsx`, `work-experience-section.tsx` and `completion-card.tsx`. Two-step confirmation for deletes in `src/components/ui/confirm-button.tsx`. New `src/components/ui/text-area.tsx`. Individual navigation now shows Dashboard and Profile.
- Forms use React Hook Form with `zodResolver`. Watched values use `useWatch` (the React Compiler lint rule rejects `watch()`).

**Decisions for user confirmation**
1. EXIF metadata is not stripped from photos. Known limitation, recorded in `SECURITY.md` section 1b. Decide before launch.
2. `visibility` on education and work entries is deferred to sub-gate 3.6 (public portfolio).
3. Column names: `educations.field_of_study` and `educations.description`; `work_experiences.job_title`, `location`, `is_current`. These deviate from the spec names and are recorded in `DATABASE_SCHEMA.md`.
4. Photo limit is 2 MiB, and the signed URL is valid for 300 s.
5. "I currently work here" clears the end date and is validated on the server.

**Checks run (real results, this session)**
| Check | Command | Result |
| --- | --- | --- |
| TypeScript | `tsc --noEmit` | Exit 0 |
| ESLint | `eslint .` | Exit 0 |
| Unit tests | `vitest run` | 15 files, 215 tests, all pass (adds profile validation, photo signature and completion, profile actions with mocked services, confirm button, and a static check of migration 0002) |
| End-to-end | `playwright test` (Chromium) | 18 passed, 12 skipped. The 6 new profile tests are skipped (gated by `E2E_SUPABASE_READY=1`), along with the 6 Phase 2 Supabase flows. Skipped, not passed. |
| Production build | `next build` | Exit 0. Protected routes are dynamic (`ƒ`). `/profile` is dynamic. |
| Client bundle secret scan | search `.next/static` for `SUPABASE_SERVICE_ROLE`, `service_role`, `sb_secret` | 24 JS files scanned, 0 hits |

**Not run (blocked on Supabase)**
- `tests/rls/profile-core.test.ts` (`npm run test:rls`): needs a live project with migrations 0001 and 0002 applied.
- `tests/e2e/profile.spec.ts`: needs `E2E_SUPABASE_READY=1` and test user credentials.
- Browser check of `/profile` at 375, 768 and 1280 px: needs a signed-in session.
- Storage checks for the photo bucket: needs the live project.

**Errors and fixes during this sub-gate**
1. `tsc`: `StorageError` has no `code` property. Logger type changed to `{ code?: string; name?: string } | null`.
2. `tsc`: `Uint8Array` was not accepted as `BlobPart`. Changed to `new Blob([Uint8Array.from(bytes)])`.
3. `tsc`: `fieldErrors` does not exist on the success branch of `ActionResult`. Test uses `toMatchObject`.
4. ESLint React Compiler warning from `watch()`. Replaced with `useWatch`.
5. A PowerShell `Set-Content` wrote cp1252 0x85 instead of the UTF-8 ellipsis, and the build failed. Bytes corrected to `E2 80 A6`. UTF-8 validity scan of `src` and `tests` is clean. Lesson: do not use `Set-Content` for non-ASCII text.
6. Build error "Invalid URL" on `/_not-found`, caused by a blank `NEXT_PUBLIC_SITE_URL`. `metadataBaseUrl()` in `src/app/layout.tsx` now trims and falls back.

**Known issues and limitations**
- No live verification of any Phase 3.1 database, RLS, storage or browser behavior. Everything above is static or unit-level.
- Photo EXIF data (including GPS) is kept. Malware scanning is not performed. Both are recorded in `SECURITY.md`.
- Phase 2 is still not accepted, so the auth these features depend on is also unverified live.
- Education and work entries are not yet linked to the public portfolio (sub-gate 3.6).

**Documentation updated:** `docs/DATABASE_SCHEMA.md` (profiles columns, educations and work_experiences deviations, photo bucket), `docs/SECURITY.md` (section 1b, photo decisions), `docs/API.md` (Phase 3.1 actions), `docs/FEATURES.md` (rows set to "Implemented, untested"), `docs/PHASE_03_INDIVIDUAL_WORKSPACE.md` (status), `docs/PROJECT_PLAN.md` (roadmap row), `docs/DEVELOPMENT_LOG.md` (this entry). `src/lib/validations/auth.ts` header comment reworded.

**Next step:** Configure the Supabase development project (fill `.env.local`, apply migrations 0001 and 0002 in the SQL Editor, set Site URL and redirect URLs), then run `npm run test:rls` and `npm run test:e2e` with `E2E_SUPABASE_READY=1`. Review Phase 3.1 and decide the five open items above. Send `APPROVE PHASE 3.2 — START NEXT PHASE` only after acceptance.

---

## 2026-12-10 — Phase 2: Authentication and user management

**Status:** Code complete and statically verified. Live Supabase flows are **blocked** (no project URL, keys or email settings were provided). Not complete per the phase done criteria. Awaiting review. Not committed to Git.

**Scope built**
- Supabase integration: `@supabase/supabase-js` 2.x and `@supabase/ssr` 0.12.7 (exact pins in `package.json`). Browser, server and admin clients in `src/lib/supabase/`. Session refresh in `src/proxy.ts` (Next.js 16 uses `proxy.ts` instead of `middleware.ts`). `getClaims()` in the proxy; `getUser()` for identity in server code.
- Environment validation with Zod (`src/lib/env/`). Missing variables throw, so the app fails loudly.
- Migration `supabase/migrations/20261210120000_auth_profiles.sql` (not applied): `profiles`, `consents`, `audit_logs`, signup trigger, `updated_at` trigger, column-level privileges so users cannot change `platform_role`, and RLS policies.
- Routes: `/register`, `/login`, `/forgot-password`, `/reset-password`, `/verify-email`, `/auth/callback`, `/logout`, `/onboarding`, `/privacy` (draft), `/dashboard` (individual), `/recruiter`, `/admin`.
- Forms: React Hook Form with the same Zod schemas on client and server (`src/lib/validations/auth.ts`).
- Access: pure `decideAccess` in `src/lib/permissions/access.ts`, server guards in `src/lib/auth/guards.ts`. Protected layouts re-check on the server.
- Audit events through `src/services/audit.ts`. Codes only; no names, emails, passwords or resume text.

**Decisions for user confirmation**
1. Route name `/register` replaces the Phase 1 placeholder `/get-started`. The Phase 1 navigation and pages now link to `/register`.
2. Key naming: `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (Supabase's current name for the public anon key). The value is the public key only.
3. `profiles.onboarded_at` added. It is not in the phase spec. It records when onboarding was completed.
4. Header desktop breakpoint moved from `md` (768 px) to `lg` (1024 px). At 768 px the Phase 1 header overflowed by 30 px. The mobile menu now covers 768 px.
5. Password policy: at least 12 characters, at most 72 UTF-8 bytes, not equal to the email, not whitespace-only. No composition rules. Breached-password checking is not implemented.

**Security behavior**
- Forgot-password and resend-verification always return the same neutral message for any email that is well formed. Missing server configuration returns an error instead, because no email is sent in that case.
- Known limitation: if the email provider fails, the neutral message is still shown. Rate-limit errors are not shown differently either, because the limit may apply only to some addresses.
- The service-role key is read only in `server-only` modules. It is never a `NEXT_PUBLIC_` variable.
- Login returns a generic error for every failure.

**Checks run (real results, this session)**
| Check | Command | Result |
| --- | --- | --- |
| TypeScript | `tsc --noEmit` | Exit 0 |
| ESLint | `eslint .` | Exit 0 |
| Unit tests | `vitest run` | 10 files, 137 tests, all pass (includes a regression test that missing configuration reports an error) |
| End-to-end | `playwright test` (Chromium) | 18 passed, 6 skipped. Skips are the Supabase flows; they are blocked, not passed. |
| Production build | `next build` | Exit 0. 17 routes. Protected routes and auth pages are dynamic (`ƒ`). |
| Client bundle secret scan | recursive search of `.next/static` for service-role and LLM key names | 22 files, 0 matches |
| Browser, header at 768 px | CDP metrics + interaction | No horizontal overflow on `/register`, `/privacy`, `/forgot-password`. Menu opens, Escape closes it and returns focus to the toggle. |
| Browser, header at 1024 px | CDP metrics | Desktop nav visible, toggle hidden, mobile panel hidden with 0 height, no overflow |
| Browser, forgot-password without config | submit | Shows the honest configuration error, not the "sent" message |

Playwright covers 375, 768, 1024 and 1280 px for `/register`, `/login`, `/forgot-password` and `/privacy` (no overflow, headings present). The header test covers the 768/1024 breakpoint.

**Not run (blocked)**
- RLS tests (`npm run test:rls`): need the migration applied to a development project and `RLS_TEST_CONFIRM_DEV_PROJECT=yes`. Not run.
- Migration: not applied. Not verified against a real database.
- Supabase auth flows (register → verify email, login, logout redirect, individual denied `/admin`, forgot-password against a real project): not run. Specs exist in `tests/e2e/auth-flows.spec.ts` and are skipped until `E2E_SUPABASE_READY=1`.
- `/auth/callback` cookie merge on a real redirect: unverified.
- Supabase MCP: not authenticated, so no schema was checked against the live project.

**Errors found and fixed**
1. Build failed: `/onboarding` prerender ran Supabase config before `await cookies()`. Fixed by reading cookies first; protected pages use `dynamic = "force-dynamic"`.
2. Static migration test false negatives: SQL comments hid statements. Fixed by stripping `--` comments before splitting.
3. Static migration test false positive on the intended `service_role` audit grant. Narrowed the check to client roles.
4. TypeScript errors in `auth-actions.test.ts` from an empty `vi.fn` argument tuple. Typed the mock.
5. Header overflow at 768 px (see decision 4).
6. Forgot-password without configuration showed "we have sent reset instructions" (false). Found in browser verification. Fixed: configuration errors now return an honest error, and the neutral message wording is "we will send".

**Known issues and limitations**
- `jsdom` 31 and `w3c-xmlserializer` 6 require Node 24.15+; local Node is 24.14.0. npm prints `EBADENGINE` warnings. Tests run.
- npm needs `NODE_OPTIONS=--use-system-ca` on this machine (TLS interception). Local setting only.
- No rate limiter is implemented. Supabase's own limits apply. Documented as a limitation in `SECURITY.md`.
- Breached-password checks are not implemented.
- Privacy notice is a draft. Contact method and provider list are pending before launch.
- Email verification and reset behavior depend on the Supabase project's email settings. Not yet configured.
- Playwright's `auth-flows` specs are not yet run against a real project.

**Documentation updated:** `README.md` (status, commands, env names), `docs/DEVELOPMENT_LOG.md`, `docs/FEATURES.md`, `docs/PHASE_02_AUTHENTICATION.md` (status), `docs/DATABASE_SCHEMA.md` (`onboarded_at`, `consents.updated_at`), `docs/DESIGN_SYSTEM.md` (header breakpoint), `docs/SECURITY.md` (checklist status, password policy, rate-limit limitation).

**Documentation also updated (later in Phase 2):** `docs/API.md` (Phase 2 route handlers and actions), `docs/ARCHITECTURE.md` (proxy and auth layout), `docs/PROJECT_PLAN.md` (phase status). `docs/PHASE_01_FOUNDATION.md` is a historical record and is unchanged; the header breakpoint change is recorded in this entry and in `DESIGN_SYSTEM.md`.

**Later in Phase 2 (no Supabase needed):**
- `resetPasswordAction` now rejects a new password equal to the account email, ignoring case. The check runs after `getUser()` because the reset schema cannot see the email. Two unit tests added (rejects equal, accepts different).
- Re-run after this change: `tsc --noEmit` exit 0; `eslint .` exit 0; `vitest run` 10 files, 139 tests, all pass. One TypeScript error was found in the new test (union narrowing) and fixed before the final run.
- Supabase work is on hold at the user's request. The migration, RLS tests and live auth flows are still not run.

**Next step:** Provide the Supabase development project URL, publishable key, service-role key (kept server-side), and email settings. Then apply the migration, run `npm run test:rls` and the auth-flow Playwright specs. Review Phase 2 and decide on the five decisions above. Send `APPROVE PHASE 3 — START NEXT PHASE` only after Phase 2 is accepted.

---

## 2026-12-10 — Phase 1: Foundation and design system

**Status:** Complete and verified locally. Awaiting review. Not committed to Git.

**Toolchain.** Versions checked against the npm registry before installing. Pinned exactly in `package.json`.

| Package | Version | Why this version |
| --- | --- | --- |
| next | 16.5.1 | Current latest. Engines: Node ≥ 20.9. |
| react, react-dom | 19.3.1 | Required by Next.js 16 |
| typescript | 6.0.3 | `eslint-config-next` and `typescript-eslint` accept TypeScript below 6.1. TypeScript 7 is excluded. |
| typescript-eslint | 8.75.0 | Latest release that accepts TypeScript 6.0 |
| eslint | 10.16.0 | Accepted by `eslint-config-next` 16.5.1 (peer ≥ 9) |
| eslint-config-next | 16.5.1 | Matches Next.js |
| tailwindcss, @tailwindcss/postcss | 4.3.5 | Current latest |
| vitest | 5.1.2 | Current latest. Peer requires Vite 6.4 to 8. |
| vite | 8.4.2 | Matches Vitest 5 and `@vitejs/plugin-react` 6 peer |
| @vitejs/plugin-react | 6.3.1 | Peer requires Vite 8 |
| jsdom | 31.0.1 | Test DOM |
| @testing-library/react, dom | 16.3.3, 10.4.2 | React 19 support, peer dom 10 |
| @testing-library/jest-dom | 6.10.0 | Version 8 exists but is not used. Major change not needed for Phase 1. |
| @testing-library/user-event | 14.6.14 | Keyboard and pointer simulation |
| lucide-react | 1.89.0 | Icons |
| clsx, tailwind-merge, class-variance-authority | 2.1.1, 3.7.3, 0.7.1 | shadcn/ui utilities |
| @fontsource-variable/inter | 5.3.1 | Self-hosted Inter (see deviation below) |
| @types/node | 24.19.4 | Matches Node 24, the runtime on this machine |
| @types/react, @types/react-dom | 19.3.3, 19.3.0 | React 19 types |

Installed 431 packages. `npm audit` reported 0 vulnerabilities.

**Environment note.** On this machine npm failed with `UNABLE_TO_VERIFY_LEAF_SIGNATURE` (TLS interception). It works with `NODE_OPTIONS=--use-system-ca` set in the shell. This is a local setting and is not committed.

**Deviations from the phase document**
1. Font: `@fontsource-variable/inter` instead of `next/font/google`. Inter is served from this app and not from Google at build time, so no third-party request is made when pages load.
2. shadcn/ui: only `Button` is added. It follows the shadcn pattern without the Radix dependency, because Phase 1 needs links and buttons only. Components are added when a screen needs them.
3. Zod, React Hook Form: not installed. No forms exist in Phase 1; Phase 2 adds them.

**Files created**
- Config: `package.json`, `tsconfig.json`, `next.config.ts`, `postcss.config.mjs`, `eslint.config.mjs`, `vitest.config.mts`, `.gitignore`, `.env.example`
- Design tokens: `src/app/globals.css`
- Shared code: `src/config/site.ts`, `src/lib/utils.ts`, `src/components/ui/button.tsx`
- Layout: `src/components/layout/` (`public-header.tsx`, `public-footer.tsx`, `public-shell.tsx`, `page-header.tsx`, `empty-state.tsx`, `section-card.tsx`)
- Routes: `src/app/layout.tsx`, `src/app/not-found.tsx`, `src/app/(marketing)/` (home, opportunities, talent, companies, about), `src/app/(auth)/` (login, get-started as not-yet-available states)
- Tests: `tests/setup.ts`, `tests/unit/public-pages.test.tsx`, `tests/unit/public-header.test.tsx`, `tests/unit/navigation-routes.test.ts`, `tests/unit/design-tokens.test.ts`
- Generated by tooling, not hand-written: `package-lock.json`, `AGENTS.md` (written by `next dev`, kept as-is)

**Files modified:** `tsconfig.json` (Next.js added `.next/dev/types/**/*.ts` to `include` during the build). Docs listed below.

**Database changes:** none.

**Checks run (real results)**
| Check | Command | Result |
| --- | --- | --- |
| TypeScript | `tsc --noEmit` | Exit 0, no errors |
| ESLint | `eslint .` | Exit 0. 26 files checked, 0 errors, 0 warnings |
| Unit tests | `vitest run` | 4 files, 45 tests, all pass |
| Production build | `next build` | Exit 0. 9 routes, all static. No warnings. |
| Production server | `next start` | All 7 public routes return 200. Unknown route returns 404. |
| Security headers | response headers | `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy` present. `X-Powered-By` removed. |
| Client bundle secret scan | search `.next/static` for service-role and LLM key names | 0 matches |
| Dev server and browser | live page in the browser tool | See below |

**Browser verification.** Dev server on port 3000.
- Home page renders. Heading, actions, and footer present at 375 px.
- Mobile menu: opens on click, `aria-expanded` changes, focus moves to the first link. Escape closes it and returns focus to the toggle. Verified in the browser.
- Layout measured in the browser at 375, 800, and 1265 px: no horizontal overflow. Desktop nav shows at 800 px and above; toggle is 44×44 px on mobile.
- Header at 800 px: nav and auth buttons on one row with a 16 px gap.
- Contrast ratios computed for every token pair (see DESIGN_SYSTEM.md).

**Errors found and fixed**
1. Border token `#e3e7ed` is 1.24:1 against white. It was the only outline on the secondary button, which WCAG 1.4.11 requires at 3:1. Added `--border-control: #64748b` (4.76:1) for control outlines. Decorative borders keep the subtle token. Added a test so this cannot regress.
2. `--radius-*` tokens referenced themselves in `globals.css`. Defined once in `@theme`.
3. `__dirname` and `import.meta.url` were unreliable in the Vitest route test. Switched to `process.cwd()`.
4. Closed mobile menu is correctly hidden from the accessibility tree. Tests now query it with `hidden: true` when checking the closed state.
5. jsdom logged an unimplemented navigation message when a link was clicked in a test. That test now prevents the default action.
6. Next.js picked an unrelated `package-lock.json` in the home directory as the workspace root. Pinned `turbopack.root` in `next.config.ts`.
7. Browser check showed a hydration warning in the dev overlay. The source was a `data-cursor-ref` attribute the browser automation tool adds to elements when it takes a snapshot. A clean page reload showed no hydration error. Not a code defect as far as I can tell.
8. Keyboard test: pressing Enter through the browser tool did not reach the page because the browser window did not have focus. Opening the menu with a keyboard key is covered by the unit test; the browser check used a real click.

**Known issues and limitations**
- The mobile menu is not a modal dialog. There is no focus trap; Tab can move past it into the page. It sits in normal page flow, so this is acceptable for Phase 1. Revisit if it becomes an overlay.
- Browser screenshots show only about 810 px of the page, so full desktop layout was checked by measurement, not by full-page screenshot.
- Not tested on real phones or tablets. Emulated widths only.
- Playwright is not installed. Per the testing rules, end-to-end tests start in Phase 2.
- Security headers are a baseline. A Content Security Policy is deferred to Phase 10.
- Privacy notice and terms pages do not exist yet. The footer says they are added before launch.
- Login and Get started are placeholder states. They collect nothing and store nothing.
- Git repository is initialized on `main` with no commits. Nothing committed.
- Vitest reports a performance hint about the jsdom environment. Not a correctness issue.

**Documentation updated:** `README.md`, `docs/PROJECT_PLAN.md`, `docs/PHASE_01_FOUNDATION.md`, `docs/DESIGN_SYSTEM.md`, `docs/FEATURES.md`, `docs/SECURITY.md`, `docs/DEVELOPMENT_LOG.md`.

**Next step:** Review Phase 1. Phase 2 also needs a Supabase project (URL, anon key, service-role key kept server-side) and an email configuration before it can start. Send `APPROVE PHASE 2 — START NEXT PHASE` only after Phase 1 is reviewed.

---

## 2026-12-10 — Phase 0: Project audit and master planning

**Status:** Documents written. Awaiting `APPROVE PHASE 1 — START NEXT PHASE`.

**Repository state found:** Empty directory at `c:\Users\koona\Desktop\hiredesk`. No git repository, no `package.json`, no Supabase project, no environment files.

**Changes:**
- Created `README.md`.
- Created `docs/MASTER_PROMPT.md` (condensed copy of the master brief).
- Created `docs/DEVELOPMENT_RULES.md`, `docs/PROJECT_PLAN.md`.
- Created `docs/PHASE_00_PROJECT_AUDIT.md` through `docs/PHASE_10_PRODUCTION_LAUNCH.md`.
- Created `docs/ARCHITECTURE.md`, `docs/DATABASE_SCHEMA.md`, `docs/DESIGN_SYSTEM.md`.
- Created `docs/FEATURES.md`, `docs/SECURITY.md`, `docs/API.md`, `docs/DEVELOPMENT_LOG.md`.
- Created `.cursor/rules/hiredesk.mdc`.

**Decisions proposed (D1–D15), pending approval:** recorded in `PHASE_00_PROJECT_AUDIT.md` section 5. Key changes from the brief:
- `profiles` keyed to `auth.users` instead of a separate `users` table.
- Single `opportunities` table for jobs and programs.
- `educations`, `work_experiences`, and `organization_invitations` added.
- Phases 3 and 6 split into sub-gates.
- AI writes go through suggestions the user accepts.

**Checks run:**
- TypeScript: not applicable (no project).
- ESLint: not applicable.
- Tests: not applicable.
- Build: not applicable.
- Documentation consistency: file list verified on disk (23 files). A full read-through for cross-references and phase numbering has not been performed yet and is open.

**Known issues:** None in code, because none exists. Node.js, package versions, and Supabase configuration are not yet verified.

**Follow-up (cross-reference read-through):** Searched all `docs/` files for phase numbers, approval phrases, and phase document references. Approval phrase is consistent across all files. Fixed one inconsistency: verification-process ownership now reads "Phase 6, with a decision record" in both `PHASE_00_PROJECT_AUDIT.md` and `PHASE_03_INDIVIDUAL_WORKSPACE.md`. No Phase 1 work has started.

**Follow-up (applicant deletion, schema review):** `applications.applicant_id` was `CASCADE`, which would have deleted recruiter notes, interview history, and feedback when a candidate deleted their account. Decided by the user: keep the application, detach the applicant, remove personal fields, and purge after 90 days. Provisional until legal review. Updated `DATABASE_SCHEMA.md` (applications, deletion table, open question 1 resolved), `SECURITY.md` (retention), `PHASE_03_INDIVIDUAL_WORKSPACE.md`, and `PHASE_04_OPPORTUNITY_RADAR.md`. Also set `interviews.organization_id` to `RESTRICT`. Still open from the same review: `created_at`/`updated_at` convention applied inconsistently, `-- personal` marker not applied uniformly, and the organization-owner rule should be a database trigger.

**Follow-up (remaining schema review items):** Fixed all three. (1) Timestamp convention now defines `created_at` on every table, `updated_at` on in-place edits, and names the append-only exceptions. (2) Personal data is now listed in a new section 8 register, which export and deletion will use, with a Phase 2 test that compares column comments to it. (3) The one-owner rule is now specified as a deferred constraint trigger in Phase 6.1. No Phase 1 work has started.

**Next step:** Await `APPROVE PHASE 1 — START NEXT PHASE`.
