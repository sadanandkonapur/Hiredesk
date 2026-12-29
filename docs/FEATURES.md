# HireDesk — Feature Status

Last checked against the code: 2026-12-29.

Status values: `Not started`, `In progress`, `Implemented, untested`, `Done`.

- `Implemented, untested` means the code and its screen exist and unit tests, type checks and the build pass. It has not been recorded as checked end to end against a live Supabase project.
- `In progress` means part of the feature exists. The note says what is missing.

Only `Done` means complete. A feature is `Done` only when it meets the definition of done in `DEVELOPMENT_RULES.md`.

| Module | Feature | Phase | Status |
| --- | --- | --- | --- |
| Foundation | Next.js app, design tokens, public pages | 1 | Done |
| Foundation | Public navigation and footer | 1 | Done |
| Foundation | Login and Get started placeholder states (no forms) | 1 | Replaced in Phase 2 |
| Auth | Register, login, logout | 2 | Implemented, untested |
| Auth | Password recovery | 2 | Implemented, untested |
| Auth | Email verification | 2 | Implemented, untested |
| Auth | Role-based onboarding | 2 | Implemented, untested |
| Auth | Protected routes and middleware | 2 | Implemented, untested |
| Auth | Profile, consent and audit schema with RLS (migration 0001) | 2 | Implemented, untested |
| Identity | Profile core and photo | 3.1 | Implemented, untested |
| Identity | Profile completion indicator | 3.1 | Implemented, untested |
| Identity | Education and experience | 3.1 | Implemented, untested |
| Identity | Skills (self-reported) | 3.2 | Implemented, untested |
| Identity | Projects | 3.2 | Implemented, untested |
| Identity | Resume upload and management | 3.3 | Implemented, untested |
| Passport | Evidence records | 3.4 | In progress (storage, rules and display exist; the entry screen is not connected) |
| Passport | Verification labels | 3.4 | In progress (labels are shown; no screen checks or verifies a link) |
| Passport | Public portfolio | 3.5 | Implemented, untested |
| Privacy | Visibility settings | 3.6 | Implemented, untested |
| Privacy | Data export | 3.6 | Implemented, untested |
| Privacy | Account deletion | 3.6 | Implemented, untested |
| Dashboard | Individual overview | 3.7 | Implemented, untested |
| Opportunities | Listing and details | 4.1 | Implemented, untested |
| Opportunities | Search and filters | 4.2 | Implemented, untested |
| Opportunities | Saved opportunities | 4.3 | Implemented, untested |
| Opportunities | Apply | 4.4 | Implemented, untested |
| Opportunities | Application tracking | 4.5 | Implemented, untested |
| Notifications | In-app notifications | 4.6 | Implemented, untested |
| AI | AI service foundation | 5.1 | Implemented, untested |
| AI | Resume extraction with confirmation | 5.2 | In progress (output format and prompt only) |
| AI | Profile suggestions | 5.3 | Implemented, untested |
| AI | Skill gap analysis | 5.4 | Implemented, untested |
| AI | Career roadmap | 5.5 | Implemented, untested |
| AI | Recommendations with explanation | 5.6 | In progress (ranking rules exist; not connected to a screen) |
| AI | Job description analysis | 5.7 | Implemented, untested |
| AI | Interview preparation | 5.8 | Implemented, untested (practice questions; answer feedback has no screen) |
| AI | Resume improvement | 5.9 | Implemented, untested |
| Recruiter | Organization registration | 6.1 | Implemented, untested |
| Recruiter | Invitations and roles | 6.1 | Implemented, untested |
| Recruiter | Team management | 6.2 | Implemented, untested |
| Recruiter | Job create, edit, publish | 6.3 | In progress (create, publish and close work; no screen to edit a saved job) |
| Recruiter | Application review | 6.4 | Implemented, untested |
| Recruiter | Shortlisting and notes | 6.5 | Implemented, untested |
| Recruiter | Pipeline | 6.5 | Implemented, untested |
| Recruiter | Candidate discovery | 6.6 | Implemented, untested (needs migration `20261229100000_fix_candidate_discovery.sql`) |
| Recruiter | Interview scheduling | 6.7 | Implemented, untested (interview feedback has no screen) |
| Recruiter | Recruiter dashboard and analytics | 6.8 | Implemented, untested |
| Talent AI | Job requirement analysis | 7.1 | In progress (table exists; recruiters have no screen to enter or confirm requirements) |
| Talent AI | Deterministic matching | 7.2 | In progress (rules and page exist; needs confirmed job requirements) |
| Talent AI | Match explanations | 7.3 | In progress (claim checks only; no explanation is generated) |
| Talent AI | Candidate comparison | 7.4 | In progress (page exists for up to 4 applicants; needs confirmed job requirements) |
| Talent AI | Missing skill identification | 7.5 | In progress (calculated; needs confirmed job requirements) |
| Talent AI | Recruiter assistance | 7.6 | In progress (suggested interview questions; needs confirmed job requirements) |
| Community | Connections | 8.1 | In progress (tables and rules only) |
| Community | Collaborator and mentor discovery | 8.2 | In progress (status is shown; no search or settings screen) |
| Community | Teams | 8.3 | In progress (list only; no screen to create a team) |
| Community | Challenges | 8.4 | Not started |
| Community | Co-founder discovery | 8.5 | In progress (status is shown; no search or settings screen) |
| Community | Communities | 8.6 | In progress (list only) |
| Community | Reporting and moderation | 8.7 | In progress (admins see a report list; no screen to report or act) |
| Analytics | Individual analytics | 9.2 | In progress (tables only) |
| Analytics | Recruiter analytics | 9.3 | Implemented, untested |
| Automation | Notifications by email | 9.5 | In progress (preferences are shown; no email is sent) |
| Automation | Scheduled and background jobs | 9.6 | Implemented, untested (scheduler must be configured on the host) |
| Launch | Security audit | 10.2 | Not started |
| Launch | RLS verification matrix | 10.3 | In progress (RLS tests are written for part of the schema) |
| Launch | Production deployment | 10.7 | In progress (see `RUNBOOK.md`; the live deployment is not confirmed here) |
