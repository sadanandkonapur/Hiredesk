# Phase 10 — Testing and Production Launch

**Status:** Code hardening, security headers, operational runbook, and static/unit/build checks complete. Live deployment, Supabase production migrations, Playwright/Lighthouse runs against live data, and third-party pen test remain pending external credentials and product-owner sign-off. Full report in `DEVELOPMENT_LOG.md`.

## Goal

Verify the whole product against its requirements, close security and accessibility gaps, deploy to production, and leave complete documentation. Earlier phases already include their own tests. This phase closes the gaps across them.

## Sub-gates

### 10.1 Full test pass
- Unit: all `services/` and `lib/validations/` modules.
- Integration: services against a local Supabase instance, including every RLS policy.
- End-to-end: every workflow in `MASTER_PROMPT.md` section 15, plus the security scenarios.
- Coverage report generated. Coverage is a signal, not a target. Gaps in permission and RLS paths are fixed before launch.

### 10.2 Security audit
- Review against `SECURITY.md` checklist.
- Verify: no service-role key in client bundle; security headers configured (CSP, HSTS, frame protections, referrer policy); cookie flags; CSRF handling on mutations; input validation on every route; file upload safeguards including malware scanning decision; rate limits in place; dependency audit run and results recorded.
- Penetration test by a qualified third party is recommended before public launch. Not performed by this project. Listed as a launch requirement for the product owner.
- Every finding recorded with severity, status, and fix.

### 10.3 RLS verification
- A matrix of tables against actors (anonymous, individual, other individual, recruiter in org, recruiter in other org, org admin, viewer, platform admin) and operations (select, insert, update, delete). Each cell has a test and an expected result.
- The matrix is saved in `SECURITY.md`.

### 10.4 Performance
- Lighthouse or equivalent on key public and dashboard pages, results recorded.
- Query plans checked for list and search endpoints on realistic seeded volumes (for example 100k opportunities and 50k profiles for testing, marked as synthetic).
- Bundle size reviewed. Heavy dependencies loaded only where used.
- Image optimization verified.

### 10.5 Accessibility
- Automated axe checks on all main routes, plus manual keyboard pass.
- Screen reader spot checks on forms, tables, and charts. Results recorded.
- Contrast verified for all tokens.

### 10.6 Responsive testing
- Playwright at 375px, 768px, 1280px, and a large desktop width. Screenshots of key pages reviewed and attached to the report.

### 10.7 Production build and deployment
- Vercel project linked to GitHub. Environment variables set in Vercel, never in the repository.
- Supabase production project with migrations applied in order. Backup and point-in-time recovery plan confirmed with the plan the account is on.
- Custom domain and HTTPS verified.
- Auth redirect URLs for production configured.
- Rollback procedure documented: previous Vercel deployment and migration reversal policy.

### 10.8 Monitoring and operations
- Error tracking, uptime checks, and alerts configured. Provider names and alert destinations recorded.
- Background job failure alerts verified with a forced failure.
- Runbook in `docs/` for: failed jobs, provider outages, auth incidents, data deletion requests.

### 10.9 Final documentation
- `README.md` with complete setup, environment, test, and deployment instructions.
- `docs/` brought up to date: architecture, schema, API, security, features, development log.
- Privacy notice and terms are drafted for legal review. They are not published by engineering alone.
- Known limitations list finalized.

## Done criteria

- All final acceptance criteria in `MASTER_PROMPT.md` section 16 are met with evidence.
- No open critical or high security findings.
- No known critical defects in the main workflows.
- Production build succeeds from a clean clone.
- Deployment instructions followed once from scratch by someone other than the author, or verified by a fresh-clone test, and recorded.
- Documentation matches the deployed behavior.
