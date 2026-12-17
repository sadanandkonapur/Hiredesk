# Phase 1 — Foundation and Design System

**Status:** Complete and verified locally. Awaiting review. Full report in `DEVELOPMENT_LOG.md` (entry "Phase 1").

## Completion summary

| Done criterion | Result |
| --- | --- |
| `npm run dev` starts without errors | Met. Dev server runs; one overlay warning traced to browser automation, not the app. |
| TypeScript check passes | Met. `tsc --noEmit` exit 0. |
| ESLint passes | Met. 26 files, 0 issues. |
| Vitest passes | Met. 4 files, 45 tests. |
| `npm run build` succeeds | Met. 9 static routes, no warnings. |
| Every public nav link resolves to a page with a real heading and defined state | Met. Tested in `navigation-routes.test.ts`, and each route checked on the production server. |
| No fabricated data or numbers | Met. Tested in `public-pages.test.tsx`. Pages use no statistics or testimonials. |
| Mobile menu opens, closes, releases focus, verified in a browser | Met for open, Escape close, and focus return. Keyboard open is covered by unit test; the browser check used a click. |
| Contrast of tokens checked and recorded | Met. Found one failing control border, fixed, and recorded in `DESIGN_SYSTEM.md`. A test enforces the ratios. |

Scope note: Git is initialized (no commits). Only `Button` from shadcn/ui is added. Font is self-hosted through `@fontsource-variable/inter` instead of `next/font/google`.

## Goal

A running Next.js application with the design system, public layout, and public pages. No authentication, no database, no fake data.

## In scope

- Check current Node.js LTS, Next.js, React, TypeScript, Tailwind, and shadcn/ui releases. Record the versions chosen and why in `DEVELOPMENT_LOG.md`.
- Initialize Git, `.gitignore`, and `.env.example` with placeholder values only.
- Next.js App Router with TypeScript in strict mode.
- Tailwind CSS configured with design tokens from `DESIGN_SYSTEM.md`.
- shadcn/ui initialized. Base components added only as they are used.
- Inter or Geist loaded through `next/font`.
- Lucide React icons.
- Shared layout primitives: `PageHeader`, `EmptyState`, `SectionCard`, `PublicHeader`, `PublicFooter`.
- Public pages:
  - Home (hero with the tagline, honest value proposition, primary CTA to Get Started, secondary to Opportunities)
  - Opportunities (empty state explaining listings are coming, no fake cards)
  - Talent (explains the recruiter workspace, no fake candidates)
  - Companies (explains organization onboarding, no fake logos)
  - About
  - Login and Get Started appear as links to routes that show "coming in Phase 2" states, or are placed as disabled-link stubs that state their status. Do not build forms here.
- Responsive navigation with a mobile menu that is keyboard accessible.
- Metadata and page titles per route.
- Vitest with React Testing Library configured, with at least one smoke test per public page.
- ESLint configured.

## Out of scope

- Supabase client, auth, database, or any API route with data.
- Dashboards or the `(individual)` and `(recruiter)` route groups beyond empty folders.
- AI of any kind.
- Forms that submit anywhere.

## Tasks

1. Verify toolchain versions and record them.
2. Scaffold the app and confirm `dev` starts.
3. Add tokens, fonts, and global styles.
4. Add layout primitives and public header and footer.
5. Build public pages with real copy and empty states.
6. Add tests for each public page and for keyboard use of the mobile menu.
7. Run the checks below and fix failures.
8. Verify in a browser at 375px, 768px, and 1280px widths.
9. Update `FEATURES.md`, `DESIGN_SYSTEM.md`, `README.md` (commands and status), `DEVELOPMENT_LOG.md`.
10. Write the phase report.

## Done criteria

- `npm run dev` starts without errors.
- TypeScript check passes with no errors.
- ESLint passes with no errors.
- Vitest passes.
- `npm run build` succeeds.
- Every public nav link resolves to a page with a real heading and a defined state.
- No page contains fabricated data or numbers.
- Mobile menu opens, closes, and traps or releases focus correctly, verified in a browser.
- Color contrast of tokens is checked and recorded for text on background and primary button.

## Expected database changes

None.

## Expected dependencies

Only what the scaffold, Tailwind, shadcn/ui, Lucide, Vitest, and React Testing Library need. Each is recorded with its version in the phase report.
