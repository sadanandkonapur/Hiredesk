# Phase 0 — Project Audit and Master Planning

**Status:** Documents written. Awaiting approval.
**Approval needed to start Phase 1:** `APPROVE PHASE 1 — START NEXT PHASE`

## 1. Goal

Establish an accurate picture of the repository, make the product and architecture decisions that later phases depend on, and write the planning documents. No application code is written in this phase.

## 2. Repository audit

| Item | Finding |
| --- | --- |
| Workspace | `c:\Users\koona\Desktop\hiredesk` |
| Contents before Phase 0 | Empty directory. |
| Git | No repository initialized. |
| `package.json` | Absent. No dependencies installed. |
| Framework config | None (no Next.js, TypeScript, Tailwind, or ESLint config). |
| Supabase | No `supabase/` directory and no project linked. |
| Environment files | None. |
| Existing components, pages, tests | None. |
| Existing documentation | None before Phase 0. |
| Cursor rules | None before Phase 0. |

**Conclusion:** This is a greenfield project. Nothing in the repository needs to be preserved, migrated, or refactored.

## 3. Environment requirements

| Requirement | Status | Needed by |
| --- | --- | --- |
| Node.js LTS | Not verified on this machine in Phase 0 | Phase 1 |
| npm or pnpm | Not verified in Phase 0 | Phase 1 |
| Git repository | Not initialized | Phase 1 |
| GitHub remote | Not created | Phase 1 (recommended) |
| Supabase project (URL, anon key) | Not created | Phase 2 |
| Supabase service-role key | Not created. Server only. | Phase 2 |
| LLM provider API key | Not provided | Phase 5 |
| Vercel project | Not created | Phase 10 |
| Email provider for auth emails | Not configured. Supabase default emails only at first. | Phase 2 |

Node version, package manager, and framework versions are checked and recorded in Phase 1 against current releases before installation. No versions are assumed here.

## 4. Gaps and corrections to the master brief

The master brief is complete as a product vision. The following points need decisions before schema or code work.

1. **Identity table.** The brief lists `users`. Supabase Auth already owns `auth.users`. Use a `profiles` table keyed by `auth.users.id`.
2. **Jobs and opportunities overlap.** The brief lists `jobs` and `opportunities`. Use one `opportunities` table with `kind` and a nullable `organization_id`.
3. **Missing profile tables.** Education and work experience appear in the feature list but not in the entity list. Add `educations` and `work_experiences`.
4. **Missing invitation table.** Recruiter invitations need a table. Add `organization_invitations`.
5. **Role model is underspecified.** Use a platform role on the profile and organization membership with roles, not a single global role.
6. **Evidence verification is underspecified.** Define allowed statuses and who may set them. See section 6.
7. **Consent and data protection.** India's Digital Personal Data Protection Act, 2023 requires a stated purpose and consent for processing personal data, plus access, correction, and erasure rights. Signup and profile features must reflect this. Legal review is outside engineering scope and must be arranged by the product owner before public launch.
8. **Phase 3 and Phase 6 are too large for one pass.** Split into sub-gates (see those phase documents).
9. **Two documentation lists overlap.** Phase 0 writes one set of documents, not duplicates.

## 5. Decisions (proposed, to confirm at the Phase 1 gate)

| # | Decision | Chosen approach | Reason |
| --- | --- | --- | --- |
| D1 | Identity source | Supabase Auth, `profiles` linked by ID | One identity system. No credential duplication. |
| D2 | Opportunity model | Single `opportunities` table | Search, save, and apply work across all kinds. |
| D3 | Who may publish listings | Platform admins and approved organizations. Individuals cannot publish public listings in v1. | Prevents spam and fake postings. |
| D4 | Verification meaning | Only a recorded check with a named source counts. A link being present is `link_checked` at most. | "Never invent verification." |
| D5 | Search | Postgres full-text search with indexes | No extra service needed at launch. |
| D6 | Notifications | In-app first. Email later, with a configured provider. | Avoids an unconfigured dependency. |
| D7 | Resume storage | Supabase Storage, private bucket, MIME and size checks, signed URLs | Resumes are sensitive. |
| D8 | AI without a key | Interface and validation only. UI states AI is unavailable. | No fabricated output. |
| D9 | Payments | None in v1 | Not in the brief's scope. |
| D10 | Government identifiers | Not collected | Data minimization. |
| D11 | Matching inputs | Skills, evidence, experience, location, preferences. No protected attributes. | Fairness and legal risk. |
| D12 | Server-side AI writes | Model output goes to `ai_suggestions`. User accepts before anything changes. | User control. |
| D13 | Extra infrastructure | None (no Redis, FastAPI, second DB, vector store) until a phase requires it | Keeps the system maintainable. |
| D14 | Route groups | `(marketing)`, `(auth)`, `(individual)`, `(recruiter)`, `(company-admin)`, `admin`, `api` | Matches the brief's roles. |
| D15 | Documentation location | All in `docs/` plus `README.md` and `.cursor/rules/hiredesk.mdc` | One predictable place. |

## 6. Verification statuses

| Status | Set by | Meaning |
| --- | --- | --- |
| `unverified` | Default on create | User-reported claim. |
| `self_reported` | User | Same as unverified, labeled as the user's statement. |
| `link_checked` | Server job that fetched the URL | The link resolved and the content mentions the skill. Not a verification of skill. |
| `verified` | Named process with `verified_by` and `verified_at` | Verified by a recorded check. The process is designed in Phase 6 with a decision record, and is not built before then. |

No status is set by an AI model.

## 7. Key risks

| Risk | Severity | Mitigation |
| --- | --- | --- |
| Scope creep from the full brief | High | One approved phase at a time. |
| Schema changes after data exists | High | Schema decisions in `DATABASE_SCHEMA.md` before Phase 2 migrations. |
| RLS mistakes expose resumes | High | RLS tests per table. Resume access tests in Phase 3 and Phase 6. |
| AI invents qualifications | High | Validation, user confirmation, no automatic writes. |
| Unconfigured services block progress | Medium | Build behind interfaces. Report blockers. |
| Legal and privacy requirements underestimated | High | Consent text, export, deletion in Phase 2 and Phase 3. Legal review by product owner. |
| Design drift | Medium | `DESIGN_SYSTEM.md` tokens. Shared components. |

## 8. Phase 0 deliverables

Created:

- `README.md`
- `docs/MASTER_PROMPT.md`
- `docs/DEVELOPMENT_RULES.md`
- `docs/PROJECT_PLAN.md`
- `docs/PHASE_00_PROJECT_AUDIT.md` (this file)
- `docs/PHASE_01_FOUNDATION.md` through `docs/PHASE_10_PRODUCTION_LAUNCH.md`
- `docs/ARCHITECTURE.md`
- `docs/DATABASE_SCHEMA.md`
- `docs/DESIGN_SYSTEM.md`
- `docs/FEATURES.md`
- `docs/SECURITY.md`
- `docs/API.md`
- `docs/DEVELOPMENT_LOG.md`
- `.cursor/rules/hiredesk.mdc`

Not created, by design:

- Next.js app, `package.json`, `tsconfig.json`, Tailwind and shadcn configuration, `.env.example`, Supabase migrations, tests. These belong to Phase 1 and Phase 2.

## 9. Checks

| Check | Result |
| --- | --- |
| TypeScript check | Not applicable. No TypeScript project exists yet. |
| ESLint | Not applicable. No project exists yet. |
| Tests | Not applicable. No code exists yet. |
| Production build | Not applicable. |
| Browser verification | Not applicable. No running app. |
| Documentation review | File list verified on disk. Cross-reference pass done: phase numbers and approval phrase checked across all files. One inconsistency (verification ownership) fixed. |

## 10. Known limitations

- No application code, so no behavior is verified.
- Node.js and package versions are not yet checked against the machine.
- Supabase, LLM, and email providers are not configured.
- The product brief is condensed in `MASTER_PROMPT.md`. The original message remains the authoritative long form.

## 11. Next action

1. Review decisions D1 to D15 in section 5. Change any you disagree with before Phase 1 begins.
2. Confirm whether a GitHub repository should be created.
3. Send `APPROVE PHASE 1 — START NEXT PHASE` to begin Phase 1.

Phase 1 will not start without that exact phrase.
