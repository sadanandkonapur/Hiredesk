# HireDesk — Project Plan

Roadmap index. Each phase has its own document with scope, tasks, and done criteria. Phases are built in order and approved one at a time.

| # | Phase | Document | Status |
| --- | --- | --- | --- |
| 0 | Project audit and master planning | [PHASE_00_PROJECT_AUDIT.md](PHASE_00_PROJECT_AUDIT.md) | Complete (documents) |
| 1 | Foundation and design system | [PHASE_01_FOUNDATION.md](PHASE_01_FOUNDATION.md) | Complete, awaiting review |
| 2 | Authentication and user management | [PHASE_02_AUTHENTICATION.md](PHASE_02_AUTHENTICATION.md) | Code complete, blocked on Supabase verification and review |
| 3 | Individual workspace | [PHASE_03_INDIVIDUAL_WORKSPACE.md](PHASE_03_INDIVIDUAL_WORKSPACE.md) | 3.1–3.7 implemented, untested (blocked on Supabase) |
| 4 | Opportunity Radar | [PHASE_04_OPPORTUNITY_RADAR.md](PHASE_04_OPPORTUNITY_RADAR.md) | Implemented, untested (blocked on Supabase) |
| 5 | AI Career Twin | [PHASE_05_AI_CAREER_TWIN.md](PHASE_05_AI_CAREER_TWIN.md) | Implemented, untested (blocked on Supabase and `LLM_API_KEY`) |
| 6 | Recruiter workspace | [PHASE_06_RECRUITER_WORKSPACE.md](PHASE_06_RECRUITER_WORKSPACE.md) | Implemented, untested (see FEATURES.md) |
| 7 | AI talent discovery | [PHASE_07_AI_TALENT_DISCOVERY.md](PHASE_07_AI_TALENT_DISCOVERY.md) | In progress |
| 8 | Community and collaboration | [PHASE_08_COMMUNITY_COLLABORATION.md](PHASE_08_COMMUNITY_COLLABORATION.md) | In progress |
| 9 | Analytics and automation | [PHASE_09_ANALYTICS_AUTOMATION.md](PHASE_09_ANALYTICS_AUTOMATION.md) | In progress |
| 10 | Testing and production launch | [PHASE_10_PRODUCTION_LAUNCH.md](PHASE_10_PRODUCTION_LAUNCH.md) | In progress |

## Ordering logic

- Foundation and auth come first because every later feature needs a session, a role, and a protected route.
- The individual workspace comes before recruiters so that real profile and resume data exists for candidate discovery to use.
- Opportunities come before the recruiter workspace because recruiter job posts are opportunities with an organization owner. The data model is shared.
- AI Career Twin comes before AI talent discovery because matching needs confirmed profile data and the same validation pipeline.
- Community comes after the core hiring loop works.
- Analytics and automation come after the data they summarize exists.
- Launch hardening is last, but security and RLS checks are added to every earlier phase's done criteria, not deferred to Phase 10.

## Risks to the plan

| Risk | Mitigation |
| --- | --- |
| Scope is far larger than one phase at a time can deliver quickly | Sub-gates in Phases 3 and 6. Each phase ends with a working vertical slice. |
| Opportunities and jobs modeled twice | One `opportunities` table with a kind and nullable organization. Decided in Phase 0, recorded in `DATABASE_SCHEMA.md`. |
| AI features built without a provider key | Phase 5 builds the service interface and validation first. Without a key the UI says AI is unavailable. No fabricated output. |
| RLS added late and leaks data | RLS is written with each table and tested in the phase that creates it. |
| Resume upload becomes an attack surface | Private bucket, MIME allowlist, size limit, signed URLs, and parsing errors handled as untrusted input. |
| Documentation drifts from code | Each phase updates its document and `FEATURES.md` before reporting. |
