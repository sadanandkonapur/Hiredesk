# Phase 6 — Recruiter and Company Workspace

**Status:** All sub-gates 6.1 to 6.8 approved and implemented, untested live: database checks, RLS tests, and browser checks are blocked until the Supabase development project exists. Full reports in `DEVELOPMENT_LOG.md`.

This phase is large. Work in sub-gates, each approved separately with `APPROVE PHASE 6.1 — START NEXT PHASE`, and so on.

## Goal

Recruiters and company administrators can create an organization, invite team members, publish jobs, receive applications, review candidates within their organization only, shortlist, schedule interviews, and move candidates through a pipeline. Every action is authorized on the server and enforced by RLS.

## Role model

- **Organization roles:** `owner`, `admin`, `recruiter`, `viewer`.
  - `owner`: everything, including transferring ownership and deleting the organization.
  - `admin`: manage members (except owner), manage jobs, view all candidates.
  - `recruiter`: create and manage jobs they own or are assigned, manage applications for those jobs, add notes, schedule interviews.
  - `viewer`: read-only access to jobs and pipeline for their organization.
- A user may belong to several organizations. Each membership is independent.
- Platform admins may view for support purposes. This access is written to `audit_logs`.

## Sub-gates

### 6.1 Organization and membership
- Tables: `organizations` (id, name, slug unique, website, description, logo path, verification_status default `unverified`, created_by, timestamps), `organization_members` (organization, user, role, status, joined_at, unique on organization and user), `organization_invitations` (organization, email, role, token_hash, expires_at, accepted_at, invited_by, revoked_at).
- Company registration with name, website, and a description. Company email domain check is a stated limitation.
- Invitation flow: admin invites by email. Token is random, stored hashed, expires, single-use. Accepting requires the invited email to match the signed-in user's verified email.
- Membership changes are audited.
- Owner cannot be removed or demoted without transferring ownership first.
- RLS: members read their organizations and members. Only admins and owners modify members. Helper functions for membership checks are `security definer` with a fixed `search_path`, and their behavior is tested.

### 6.2 Company profile and team management
- Organization profile editing.
- Team page: list members, change roles, remove members, revoke invitations.
- Permission tests for each role against each action.

### 6.3 Job creation, editing, and publishing
- Jobs are `opportunities` rows with `organization_id` set and `kind` as a job kind.
- Create and edit forms with the same Zod schema used on the server.
- Statuses: `draft`, `published`, `closed`. Publish requires required fields and an explicit confirmation.
- Closing a job stops new applications and keeps history.
- Deleting a job with applications is not allowed. It can be closed or archived.
- Job skills: required and preferred, using the skill catalog.
- Public visibility follows Phase 4 rules.
- Job posting for organizations is allowed only for approved organizations (decision D3). Approval is done by a platform admin in a simple queue. Until approved, the recruiter can create drafts only.

### 6.4 Applications and candidate review
- Recruiter sees applications only for jobs in organizations they belong to, with the role permitting it.
- Candidate view shows: profile, confirmed skills with evidence and their verification labels, projects, resume (through a signed URL after authorization), and the application's cover note.
- Candidate data outside the application context is not visible. A recruiter cannot browse all users. (Discovery is 6.6.)
- Every candidate view writes an audit entry.
- Status changes write `application_events` and notify the applicant (wires Phase 4 notifications).

### 6.5 Shortlisting, notes, and pipeline
- Pipeline board or table per job: columns follow application statuses. Drag and drop is optional. A keyboard-accessible status select is required.
- Shortlist action sets status `shortlisted`.
- Recruiter notes: table `recruiter_notes` (application, author, body, created_at). Visible only to organization members who can see the application. Not visible to the candidate.
- Bulk status change with confirmation.

### 6.6 Candidate discovery
- Searches only candidates who have opted in to discovery (profile setting from Phase 3). Opt-out candidates are never returned.
- Filters: skills, location, work mode, experience range, verification label, portfolio presence.
- Results show a summary and the matching fields, not the full profile. Full profile requires a view action that is audited.
- Discovery results are paginated and rate limited.
- No protected attributes in filters.

### 6.7 Interview scheduling
- Table: `interviews` (application, organization, scheduled_at, duration, format, location or link, interviewer ids, status, created_by).
- Table: `interview_feedback` (interview, author, rating or outcome, notes, created_at). Feedback visible to organization members only.
- Candidate sees the scheduled time and link in their applications view. No calendar provider integration in this sub-gate.
- Time zone handling: store UTC, display in the user's chosen time zone, default `Asia/Kolkata`.
- Conflicts: the system warns when an interviewer already has an interview at the same time. It does not block.

### 6.8 Recruiter dashboard and analytics
- Overview: active jobs, applicants, shortlisted, interviews, offers, hires. All from queries.
- Hiring funnel and applications over time with date filters. Empty datasets show an empty state.
- Job performance table: views if tracked, applications, shortlisted, hired. Views are not tracked until a view counter exists. Do not show a views column with fake data.
- Recruiter workload: applications assigned or reviewed per member. Only from `application_events`.

## Out of scope

- AI candidate matching (Phase 7).
- Email invitations if no provider is configured. Use a copy-link fallback and document it.
- ATS integrations.

## Done criteria per sub-gate

- All actions enforced server-side and by RLS. Tests cover each role against each action.
- Cross-organization tests: a recruiter in organization A cannot read organization B's jobs, applications, candidates, notes, or interviews.
- Candidate tests: a candidate cannot read recruiter notes or feedback.
- Invitation tests: expired, reused, revoked, and wrong-email tokens are rejected.
- Discovery tests: opted-out candidates never appear.

## Phase-level done criteria

- Playwright: registration → organization creation → job creation → publish → applicant applies → recruiter reviews → shortlists → schedules interview → updates status. Each step verified on the real data.
- All RLS and permission tests pass and are recorded in the report.
