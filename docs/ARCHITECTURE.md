# HireDesk — Architecture

**Status:** Phase 1 (foundation) and Phase 2 (auth) code exists. Other layers are design only until their phase is built.

**Phase 2 auth layout.** Next.js 16 uses `src/proxy.ts` instead of `middleware.ts`. It refreshes the Supabase session with `getClaims()` and redirects signed-out visitors from protected paths. Identity checks on the server use `getUser()`. Access decisions are a pure function in `src/lib/permissions/access.ts`. Server guards in `src/lib/auth/guards.ts` call it and are used by every protected layout and page.

## 1. Request flow

```text
Browser
  → Next.js App Router (Server Components by default)
  → Server Actions or Route Handlers (input validated with Zod)
  → services/        business rules, no JSX, no prompt text
  → lib/supabase/    server client bound to the user's session cookie
  → Postgres with Row Level Security, Storage with policies
  → services/ai/    the only module that calls an LLM provider
```

Client components handle interaction only. They call server actions or fetch from route handlers. They never construct privileged queries.

## 2. Layers and responsibilities

| Layer | Location | Responsibility | Must not |
| --- | --- | --- | --- |
| Routes | `src/app/` | Layouts, pages, route protection calls | Contain SQL or business rules |
| Components | `src/components/` | Presentation and interaction | Decide permissions, call the database directly |
| Features | `src/features/` | Feature-specific UI and hooks, grouped by domain | Import from another feature's internals |
| Services | `src/services/` | Business logic per domain, transaction boundaries | Render UI |
| Lib | `src/lib/` | Supabase clients, auth helpers, permission checks, validation schemas, utils | Hold feature logic |
| AI service | `src/services/ai/` | Provider interface, prompts, schemas, runner | Write to profile tables directly |
| Database | `supabase/migrations/` | Schema, constraints, indexes, RLS, triggers | Hold application logic that belongs in services |

## 3. Directory layout

Adapted from the master brief. The `src/` directory is used, so application code is separated from configuration and documentation.

```text
src/
  app/
    (marketing)/          public pages
    (auth)/               register, login, recovery, verification
    (individual)/         individual workspace
    (recruiter)/          recruiter workspace (organization-scoped)
    (company-admin)/      organization administration
    admin/                platform administration
    api/                  route handlers (webhooks, cron entry points, exports)
  components/
    ui/                   shadcn/ui primitives
    layout/               page header, shells, footer
    navigation/           nav definitions and components
    dashboard/            dashboard widgets
    profile/ opportunities/ portfolio/ recruiter/ analytics/ forms/
  features/
    authentication/ professional-identity/ opportunities/ proof-of-work/
    career-ai/ talent-discovery/ collaboration/ notifications/
  lib/
    supabase/             clients and session-refresh helpers (proxy.ts)
    auth/                 session and role helpers
    permissions/          policy functions used by services and routes
    validations/          shared Zod schemas
    utils/
  services/
    profiles/ opportunities/ recruitment/ applications/ ai/ notifications/ analytics/
  hooks/
  types/
  config/                 site metadata, feature flags, nav config
supabase/
  migrations/
  seed.sql
tests/
  unit/  integration/  e2e/
docs/
```

Folders are created when a phase needs them. Empty folders are not committed in Phase 0.

## 4. Route groups and roles

| Group | Who | Gate |
| --- | --- | --- |
| `(marketing)` | Everyone | None |
| `(auth)` | Everyone | Redirects signed-in users away from login |
| `(individual)` | Any verified member | Session plus verified email |
| `(recruiter)` | Members of at least one organization | Session plus organization membership, checked per organization in each request |
| `(company-admin)` | Organization `owner` or `admin` | Membership role checked per organization |
| `admin` | `platform_admin` | `profiles.platform_role` checked on the server |

Navigation is generated from the same permission definitions the server uses, so a link never appears that the server would refuse. The server remains the authority.

## 5. Identity and roles

- **Identity:** `auth.users`. Owned by Supabase Auth.
- **Profile:** `profiles.id` references `auth.users.id`. Created by trigger.
- **Platform role:** `profiles.platform_role` (`member`, `platform_admin`). Changed only by the service role.
- **Primary role:** `profiles.primary_role` (`individual`, `recruiter`). Chooses the default dashboard. Does not grant access by itself.
- **Organization role:** `organization_members.role` (`owner`, `admin`, `recruiter`, `viewer`). Per organization.

A person can be an individual and a recruiter at once. Access comes from the relevant record, not from a single global label.

## 6. Authorization order

Every protected operation runs these checks in order:

1. **Session:** a valid Supabase session from the cookie. Missing session returns unauthenticated.
2. **Application check:** the service checks platform role or organization membership and role for this action, using functions in `lib/permissions/`.
3. **Database check:** RLS policies enforce the same rule. If the application check were missing, RLS still returns no rows or rejects the write.

RLS tests verify step 3 independently of step 2.

## 7. Data access patterns

- Reads for owner-only data use the user's session client. RLS applies.
- Operations that must cross ownership boundaries (for example, admin actions, account deletion, scheduled jobs) use the service-role client only in server code, after step 2 passes, and write an audit entry.
- Public reads use an explicit column list or a restricted view. They do not select whole rows from private tables.
- Service-role client is created in one module that is marked server-only. Importing it into a client component is a build error.

## 8. Files and storage

- Buckets are private. Object paths are `{owner_id}/{purpose}/{uuid}.{ext}`.
- Storage policies allow the owner to write their own prefix. Reads go through server code that creates a short-lived signed URL after authorization.
- Uploads are checked for size and MIME signature on the server before storage.

## 9. AI architecture

```text
features/career-ai (UI)
  → services/ai/runner         timeout, retry policy, status, dedupe by input hash
    → services/ai/providers    one adapter per provider, behind an interface
    → services/ai/prompts      versioned templates; untrusted content in delimited fields
    → services/ai/schemas      Zod output schemas
  → ai_runs, ai_suggestions    persisted state
  → services/profiles          applies accepted suggestions via normal rules
```

- No provider key → runner returns `unavailable`. No mock output reaches users.
- The runner never writes profile data.
- Model output is validated before storage. Invalid output is stored as `invalid_output` and not shown.

## 10. Background work

Introduced in Phase 9. Scheduled tasks run through a protected route or a database scheduler, depending on the platform verified in Phase 9. Every job is idempotent and uses a lock.

## 11. Configuration and secrets

| Variable | Exposed to browser | Used in |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Yes | Browser and server clients |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Yes (protected by RLS) | Browser and server clients |
| `SUPABASE_SERVICE_ROLE_KEY` | No | Server-only module, admin and job code |
| `LLM_API_KEY` | No | `services/ai/providers` |
| Email provider key (Phase 9) | No | `services/notifications` |

Environment is validated at startup with Zod. The repository holds `.env.example` with placeholders only.

## 12. Decisions deliberately deferred

- Email provider: Phase 9.
- Background job runner: Phase 9, after platform verification.
- Vector search: only if Phase 7 deterministic matching is shown insufficient.
- Rate limiter mechanism: Phase 2 decides for auth, verified on the hosting target. Revisited in Phase 5.
- Malware scanning for uploads: Phase 10 decision.
- Real-time messaging: not in scope without a new decision record.
