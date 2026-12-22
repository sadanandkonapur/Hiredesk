# HireDesk

**Discover opportunities. Prove your skills. Build your career. Connect with the right people.**

HireDesk is an AI-assisted career growth and talent discovery platform. It combines professional identity, opportunity discovery, proof-of-work portfolios, an AI career assistant, recruiter workspaces, and community collaboration. The initial market is India, with a globally scalable design.

## Status

The application includes individual and recruiter workspaces, public job search, portfolios, applications and optional AI tools. Public release requires a configured deployment, database migrations, working email delivery and review of the draft privacy notice.

See the [production runbook](docs/RUNBOOK.md#release-checks) for setup, verification and rollback. Run `npm run check:production` with the target environment to identify configuration gaps without sending emails or modifying data.

## Stack

- Next.js 16 (App Router), React 19, TypeScript 6
- Tailwind CSS 4, shadcn/ui pattern, Lucide icons
- Inter (self-hosted via `@fontsource-variable/inter`)
- ESLint 10 with `eslint-config-next`
- Vitest 5, Testing Library, jsdom
- Supabase (PostgreSQL, Auth, Storage, RLS), React Hook Form, Zod, Playwright and an optional OpenAI-compatible provider

Exact versions and the reason for each are in [docs/DEVELOPMENT_LOG.md](docs/DEVELOPMENT_LOG.md) under the Phase 1 entry.

## Getting started

Requirements:
- Node.js 22.12 or newer, 24 recommended (`engines` in `package.json`)
- npm 11 or newer

```bash
npm ci
npm run dev          # http://localhost:3000
```

Commands:

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server |
| `npm run build` | Production build |
| `npm start` | Serves the production build (run `build` first) |
| `npm run typecheck` | TypeScript check, no emit |
| `npm run lint` | ESLint over the whole project |
| `npm test` | Vitest, runs once |
| `npm run test:watch` | Vitest in watch mode |
| `npm run test:rls` | RLS tests against the Supabase development project. Needs `.env.local` and `RLS_TEST_CONFIRM_DEV_PROJECT=yes`. Never run against production. |
| `npm run test:e2e` | Playwright end-to-end tests. Starts `npm run dev` unless `E2E_BASE_URL` is set. Supabase-dependent specs are skipped unless `E2E_SUPABASE_READY=1`. |

### Network trouble during install

If npm fails with `UNABLE_TO_VERIFY_LEAF_SIGNATURE`, the machine is probably behind a network proxy that re-signs HTTPS traffic. Node can then use the Windows certificate store:

```powershell
$env:NODE_OPTIONS = "--use-system-ca"
npm install
```

Do not commit this setting. Fix the proxy's root certificate on the machine where possible.

## Project layout

```text
src/
  app/              routes (route groups: (marketing), (auth)), global CSS tokens
  components/
    layout/         page header, empty state, section card, public header, footer
    ui/             shared primitives (Button)
  config/           site metadata and navigation
  lib/              utilities
tests/
  setup.ts
  unit/             Vitest and Testing Library tests
docs/               planning, architecture, schema, design, security, log
```

## Documentation

| Document | Purpose |
| --- | --- |
| [docs/MASTER_PROMPT.md](docs/MASTER_PROMPT.md) | Product and engineering brief |
| [docs/DEVELOPMENT_RULES.md](docs/DEVELOPMENT_RULES.md) | Phase gate and definition of done |
| [docs/PROJECT_PLAN.md](docs/PROJECT_PLAN.md) | Roadmap index |
| [docs/PHASE_00_PROJECT_AUDIT.md](docs/PHASE_00_PROJECT_AUDIT.md) | Audit and decisions |
| [docs/PHASE_01_FOUNDATION.md](docs/PHASE_01_FOUNDATION.md) | Phase 1 scope and completion summary |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Architecture and role model |
| [docs/DATABASE_SCHEMA.md](docs/DATABASE_SCHEMA.md) | Database design and access policies |
| [docs/DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md) | Visual standards, tokens, measured contrast |
| [docs/FEATURES.md](docs/FEATURES.md) | Feature status |
| [docs/SECURITY.md](docs/SECURITY.md) | Security and privacy requirements |
| [docs/API.md](docs/API.md) | API surface (added per phase) |
| [docs/DEVELOPMENT_LOG.md](docs/DEVELOPMENT_LOG.md) | Chronological work log |

## Environment

Copy `.env.example` to `.env.local` for local development. Set production values separately on the host.

| Variable | Scope | Needed from | Purpose |
| --- | --- | --- | --- |
| `NEXT_PUBLIC_SITE_URL` | Public | Phase 2 | Site origin used in auth email links, for example `http://localhost:3000` |
| `NEXT_PUBLIC_SUPABASE_URL` | Public | Phase 2 | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Public | Phase 2 | Supabase publishable key (the public anon key), protected by RLS |
| `SUPABASE_SERVICE_ROLE_KEY` | Server only | Phase 2 | Admin operations. Never sent to the browser. |
| `LLM_API_KEY` | Server only | Phase 5 | AI provider key |
| `CRON_SECRET` | Server only | Phase 9 | Bearer credential for scheduled cleanup |

## Working agreement

One phase at a time. No phase starts without the approval phrase `APPROVE PHASE [NUMBER] — START NEXT PHASE`.
