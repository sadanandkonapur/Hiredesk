# Phase 4 — Opportunity Radar

**Status:** Approved (`APPROVE PHASE 4 — START NEXT PHASE`) and implemented, untested live: database checks, RLS tests, `EXPLAIN` query plan checks, and browser checks are blocked until the Supabase development project exists. Full report in `DEVELOPMENT_LOG.md`.

## Goal

Individuals can discover, filter, save, apply to, and track HireDesk opportunities. Applications persist, and status updates notify the applicant. External openings link to the employer’s original posting. The employer handles those applications directly.

## Sub-gates

### 4.1 Opportunity data and listing
- Table: `opportunities` with `kind` (`full_time`, `internship`, `part_time`, `freelance`, `hackathon`, `technical_challenge`, `mentorship`, `learning`, `startup_collaboration`, `cofounder`), `title`, `summary`, `description`, `organization_id` nullable, `status` (`draft`, `published`, `closed`), `work_mode` (`remote`, `hybrid`, `on_site`), `locations` (array), `experience_min_years`, `experience_max_years`, `compensation_text` (free text, optional), `deadline`, `published_at`, `created_by`, timestamps.
- Table: `opportunity_skills` (opportunity, skill, `required` boolean).
- Public listing at `/opportunities` with pagination (cursor or page size 20), empty state, and loading skeletons.
- Opportunity detail page at `/opportunities/[id]` with a clear primary action (Apply, or Sign in to apply).
- Only `published` rows are visible to non-owners. Drafts are visible to the creator and platform admins.
- Apply `20261221160000_live_opportunities.sql` to retire legacy samples and enforce eligibility for public reads, saves and applications. Only published, non-sample listings from verified organizations with a current publication date and no elapsed deadline qualify.
- The server reads public listings from the [Ashby Job Postings API](https://developers.ashbyhq.com/docs/public-job-posting-api) and [Greenhouse Job Board API](https://developers.greenhouse.io/job-board.html). Confirm each new board and its link format against the employer’s careers page before adding it to `src/services/employer-openings.ts`. Searches stay on HireDesk. The server shares public results for up to one minute and omits failed boards after expiry.
- Employer listings default to software development titles from the last 30 days. The 24-hour, 7-day and 30-day filters use Ashby’s last publication time or Greenhouse’s first publication time. Each card identifies which date is available. Employers rotate within each recency group before pagination. Missing employment types and work modes are omitted.

### 4.2 Search and filters
- Postgres full-text search on title, summary, and description with a GIN index.
- Filters: category (kind), location, work mode, experience range, skills, deadline status. Filters are URL-driven so results are shareable and back navigation works.
- Clear active filters control. Result count shown.
- Indexes for the filter columns used. Query plans checked with `EXPLAIN` on seeded data and recorded.

### 4.3 Saved opportunities
- Table: `saved_opportunities` (user, opportunity, created_at) with unique constraint on the pair.
- Save and unsave toggle with optimistic UI that reverts on failure.
- Saved list in the individual workspace.

### 4.4 Applications
- Table: `applications` (id, opportunity, applicant, status, cover_note nullable, resume_id nullable, profile_snapshot_at, submitted_at, unique on opportunity and applicant).
- Apply flow: choose a resume (required if the opportunity requires one), review profile summary, confirm, submit. Submission is idempotent: a second submit for the same pair returns the existing application.
- Applicant sees only their own applications.
- The applicant cannot apply to a closed or draft opportunity. Enforced in the server action and in the database with a check.
- Resume snapshot: the application references a resume and stores the storage path at the time of application, so the user can later replace their primary resume without changing what was sent. Access to that file is still controlled by policy.

### 4.5 Application tracking and status
- Table: `application_events` (application, from_status, to_status, actor, note, created_at).
- Statuses for individuals: `submitted`, `under_review`, `shortlisted`, `interview`, `offer`, `hired`, `rejected`, `withdrawn`. Only recruiters update statuses, which is built in Phase 6. In this phase, the applicant can withdraw.
- Applicant timeline view showing events.
- Withdraw action with confirmation.

### 4.6 Notifications
- Table: `notifications` (recipient, type, title, body, link, read_at, created_at).
- In-app notification list and unread count in the header. Mark read.
- Notifications are created by server code on: application submitted, application withdrawn. Status-change notifications are wired in Phase 6.
- No email notifications in this phase.

### 4.7 Individual dashboard update
- Applications count by status, real.
- Saved count, real.
- Recommendations remain as an explicit placeholder until Phase 5.

## Out of scope

- AI recommendations (Phase 5).
- Recruiter-created listings (Phase 6).
- Email notifications.

## Done criteria

- Current listings display, filter, and paginate correctly on mobile, tablet, and desktop.
- Draft and closed opportunities are not visible to other users. RLS tests verify this.
- Apply is idempotent. A duplicate submit creates one application. Tested.
- Applicant A cannot read applicant B's applications or events. RLS tests verify this.
- Account deletion with an application: the application is kept with `applicant_id` NULL, resume and cover note removed, `deletion_due_at` set to 90 days out. Recruiter notes and events remain attached. Tested.
- The 90-day purge is run by a function that is tested in this phase. It runs on a schedule only from Phase 9. Until then it runs manually and this is listed as a known limitation.
- Withdraw works and records an event.
- Playwright: discover opportunity → apply → track application (the individual workflow in `MASTER_PROMPT.md` section 15).
- All checks pass and the report lists search query plans.
