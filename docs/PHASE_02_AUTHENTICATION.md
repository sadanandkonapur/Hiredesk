# Phase 2 — Authentication and User Management

**Status:** Code complete and statically verified. Live Supabase flows, the RLS test run and the migration are **blocked** until a Supabase development project is provided. Not complete against the done criteria below. Full report in `DEVELOPMENT_LOG.md` (entry "Phase 2").

## Goal

Users can register, verify email, log in, log out, recover their password, choose a role during onboarding, and reach only the routes their role allows. Profile rows exist for every user and are protected by RLS.

## Prerequisites

- Supabase project created. URL and anon key in `.env.local`. Service-role key in server environment only.
- Configure [custom SMTP](https://supabase.com/docs/guides/auth/auth-smtp) in Supabase Auth before public registration. The built-in sender is restricted to project team addresses and has a low shared hourly quota. Keep email confirmation enabled. Verify the sending domain and test delivery to a non-team inbox before release.
- Set `NEXT_PUBLIC_SITE_URL` to the deployed HTTPS origin in production. Allow the confirmation and reset callbacks for that origin in Supabase URL Configuration. Keep localhost for development only.

### Diagnosing signup failures

Check the server’s `signup_failed` event and the project’s Auth logs. `over_email_send_rate_limit` points to email delivery limits. Check SMTP settings, delivery logs and the project email quota. `email_address_not_authorized` indicates that the default sender cannot deliver to the recipient. For `over_request_rate_limit`, check repeated submissions and [Auth rate limits](https://supabase.com/docs/guides/auth/rate-limits). A client cooldown helps avoid repeats and cannot reset a project quota.

## In scope

### Supabase integration
- `@supabase/supabase-js` and `@supabase/ssr` with the current versions verified in Phase 2.
- Browser client, server client, and middleware session refresh in `lib/supabase/`.
- Environment validation with Zod at startup. Missing variables fail loudly.

### Schema (migration 0001)
- `profiles`: `id` (references `auth.users.id`, on delete cascade), `platform_role` (`member` or `platform_admin`, default `member`), `primary_role` (`individual`, `recruiter`, default `individual`), `full_name`, `headline` nullable, `created_at`, `updated_at`.
- `consents`: `id`, `user_id`, `purpose` (for example `account`, `profile_publishing`, `ai_processing`), `version`, `granted_at`, `withdrawn_at` nullable.
- `audit_logs`: `id`, `actor_id` nullable, `action`, `entity_type`, `entity_id`, `metadata` (no personal content), `created_at`.
- Trigger creating a `profiles` row when `auth.users` gets a new row.
- Trigger setting `updated_at`.
- RLS enabled on all three tables. Policies: a user reads and updates only their own `profiles` row, but cannot change `platform_role`. `platform_role` changes only through the service role. `consents` owner only. `audit_logs` insert by service role only, read by platform admins.

### Application
- Routes: `/register`, `/login`, `/forgot-password`, `/reset-password`, `/verify-email`, `/auth/callback`, `/logout`.
- Registration form with React Hook Form and a shared Zod schema. Fields: name, email, password, role choice (individual or recruiter), and explicit consent checkbox with a link to the privacy notice. The consent text states the purpose.
- Password rules: minimum length and checks against an allowlisted policy documented in `SECURITY.md`. No password is stored or logged by the app.
- Login and logout using Supabase Auth.
- Password reset flow.
- Email verification handling. If not verified, the user sees a verify-email state and cannot reach the workspace.
- Onboarding step that sets `primary_role` and collects the minimal fields needed to create the profile.
- `middleware.ts` refreshes the session and redirects unauthenticated users from protected routes.
- Protected layouts: `(individual)` requires a session and verified email. `(recruiter)` requires a session and `primary_role` recruiter, and still defers organization checks to Phase 6. `admin` requires `platform_admin` and is checked on the server in the layout and in each handler.
- Server-side check functions in `lib/auth/` and `lib/permissions/`. Components never make the decision.
- Basic rate-limit strategy for login and reset endpoints documented. Implement the limiter only if the chosen mechanism is verified to work on the hosting target. If not, mark as a known limitation.

## Out of scope

- Organization creation or invitations (Phase 6).
- Profile content beyond name and headline (Phase 3).
- OAuth providers. Add later only if approved.
- Account deletion and data export execution (designed here, implemented in Phase 3 with profile data).

## Tasks

1. Verify current Supabase SDK and Next.js auth integration guidance. Record versions.
2. Create the migration and RLS policies. Apply to the development project.
3. Write RLS tests that connect as two different users and as anonymous. Cover: a user cannot read another user's profile or consent; a user cannot set `platform_role` to `platform_admin`; anonymous cannot read any profile.
4. Build auth pages and forms.
5. Build middleware and protected layouts.
6. Build onboarding.
7. Write unit tests for schemas and permission helpers.
8. Write Playwright tests:
   - Register → verify email (use the Supabase test flow or a seeded verified test user) → log in → reach individual shell.
   - Log out → protected route redirects to login.
   - Individual user requesting `/admin` is denied.
   - Forgot password request shows a neutral confirmation regardless of whether the email exists.
9. Verify in a browser at three widths.
10. Update docs and report.

## Done criteria

- Every auth flow above works against the real Supabase development project.
- RLS tests pass. The results are recorded in the phase report.
- Admin route is denied to non-admins on both the layout and a direct server call.
- Forgot-password response does not reveal account existence.
- No service-role key appears in any client bundle. Verify by searching the build output.
- TypeScript, ESLint, Vitest, Playwright, and production build pass.

## Expected database changes

Migration 0001 as described, plus RLS policies and tests.

## Expected dependencies

Supabase client packages, Zod, React Hook Form, `@hookform/resolvers`, and a test client for Supabase if used.

## Known risks

- Email verification in development depends on the Supabase inbox configuration. Record the chosen approach.
- Testing admin access needs a seeded admin account. The seed is created with the service role and is never committed with a real password.
