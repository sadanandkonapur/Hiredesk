# Phase 8 — Community and Collaboration

**Status:** Approved and implemented (8.1–8.8), untested live: database checks, RLS tests, and browser checks are blocked until the Supabase development project exists. Full report in `DEVELOPMENT_LOG.md`.

## Goal

Individuals can find collaborators, mentors, and co-founders, send and answer connection requests, form teams, join communities, and report abuse. Privacy controls apply to everything, and moderation tools exist before the feature is opened to the public.

## Sub-gates

### 8.1 Connections
- Table: `connections` (requester, addressee, status `pending`, `accepted`, `declined`, `withdrawn`, `blocked`, created_at, responded_at). Unique on the unordered pair.
- Send, accept, decline, withdraw, and block.
- Blocking hides each user from the other in all discovery and messaging surfaces.
- RLS: only the two parties can see a connection row. Blocks are visible only to the blocker.

### 8.2 Collaborator and mentor discovery
- Discovery only includes users who opted in per category: collaborator, mentor, co-founder. Separate settings.
- Filters: skills, location, availability, category.
- Shows summary fields and verification labels. Full profile follows the Phase 3 public rules, not more.
- Mentorship requests: table `mentorship_requests` (mentee, mentor, message, status, created_at). Message is limited in length and stored for the two parties only.

### 8.3 Teams
- Tables: `teams` (id, name, description, visibility, created_by), `team_members` (team, user, role `lead` or `member`, status), `team_invitations`.
- Create team, invite by user search (opted-in users only), accept or reject.
- Team visibility: private or members-only. No public team directory in this sub-gate.

### 8.4 Project challenges and collaboration opportunities
- Challenges are opportunities of kind `technical_challenge` or `hackathon` created by platform admins or approved organizations (decision D3).
- Individuals can join a challenge as a team. Team submission is a link or a file, with the same evidence rules as Phase 3.
- Completing a challenge does not create a verified evidence record automatically. It creates an unverified submission that the individual can add to their passport.

### 8.5 Co-founder discovery
- Separate opt-in. Shows stage, skills, commitment level, and location preference that the user chose to publish.
- No financial, equity, or personal-financial data is collected.

### 8.6 Communities
- Table: `communities` and `community_members`. Created by platform admins in v1.
- Community feed is out of scope. Communities show membership and linked opportunities only.

### 8.7 Reporting and moderation
- Table: `reports` (id, reporter, target_type, target_id, reason_code, details, status `open`, `actioned`, `dismissed`, reviewed_by, reviewed_at, created_at).
- Users can report profiles, teams, challenges, opportunities, and messages in mentorship requests.
- Moderation queue in the platform admin area with actions: dismiss, warn (recorded), hide content, suspend account. Each action is audited.
- Reporter identity is not revealed to the reported user.
- Reports are rate limited per user.

### 8.8 Privacy settings for community
- Per-category opt-in toggles, default off.
- Export and deletion from Phase 3 include connections, team memberships, and mentorship requests.

## Out of scope

- Real-time chat. Messages are limited to mentorship requests in this phase. Chat requires a separate decision record.
- Public community feeds.
- Payments for mentorship.

## Done criteria

- Connection and block rules tested for both directions.
- Discovery excludes opted-out and blocked users. Tested.
- Report and moderation flow works end to end, with audit entries.
- A suspended account cannot sign in or appear in discovery. Tested.
- Playwright: send connection → accept → create team → invite → report a profile → admin reviews and actions the report.
