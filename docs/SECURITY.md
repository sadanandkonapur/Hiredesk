# HireDesk — Security and Privacy

**Status:** Requirements and open decisions. Controls are implemented and verified in the phase that introduces them. This document lists the checklist; it does not claim any control is active yet.

## 1. Security requirements

| Area | Requirement | Introduced | Verified |
| --- | --- | --- | --- |
| Authentication | Supabase Auth, email verification before workspace access | 2 | Phase 2: code written and unit-tested (access decision). Not run against a Supabase project (blocked). |
| Passwords | Minimum length and a documented policy. Never logged or stored by the app. | 2 | Phase 2: policy in section 2a below, unit-tested. Not run end to end (blocked). |
| Sessions | Cookie-based session via `@supabase/ssr`. Refresh in middleware. | 2 | Phase 2: `src/proxy.ts` refreshes via `getClaims()`. Not run against a Supabase project (blocked). |
| Authorization | Server check first, RLS second, tested independently | 2 onward | Phase 2: server guards in `src/lib/auth/guards.ts`. RLS tests written in `tests/rls/`, not run (blocked). |
| RLS | Enabled on all user-data tables, default deny, tested per table | 2 onward | Phase 2: policies written in migration 0001, not applied. Tests not run (blocked). |
| Organization isolation | Membership-based access, cross-organization tests | 6 | Not yet |
| Admin routes | `platform_admin` checked on server in layout and handlers | 2 | Phase 2: `src/app/admin/layout.tsx` and the admin page check the role. The audit read is also enforced by RLS. Not run against a Supabase project (blocked). |
| Input validation | Zod on client and server for every input | 1 onward | Not applicable in Phase 1 (no inputs exist yet) |
| Secrets | Service-role and LLM keys server-only. Only `NEXT_PUBLIC_` values reach the browser. | 1 onward | Partly verified in Phase 1: no secret is used yet. `.env.example` has placeholders; `.gitignore` excludes `.env*.local`. |
| Client bundle | Build output searched for service-role key | 2, and 10 | Phase 2: recursive search of `.next/static` (22 JS files) for `SUPABASE_SERVICE_ROLE_KEY`, `service_role` and `LLM_API_KEY`: 0 matches. |
| File uploads | Private bucket, MIME signature check, size limit, owner-only write, signed URL reads | 3.3 | Implemented, untested (needs Supabase). Resumes: private bucket `resumes`, 5 MiB limit, PDF/DOCX byte-signature check, 120 s signed URLs. Malware scanning is **not implemented** (known limitation, Phase 10). |
| Malware scanning | Decision needed. Not provided in v1 unless approved. | 10 | Not decided |
| Rate limiting | Auth, reset, discovery, AI, and upload endpoints. Mechanism verified on hosting. | 2, 5, 6 | Phase 2: **known limitation**. No application-level limiter is implemented. Supabase Auth's own limits apply; they have not been verified on the hosting target. Decide before launch. |
| Audit logs | Actor, action, entity, timestamp. No personal content. | 2 onward | Phase 2: `audit_logs` table and `recordAuditEvent` (codes only, never fails the caller). Inserts are service-role only. Not run against a database (blocked). |
| Security headers | CSP, HSTS, frame protection, referrer policy | 10 | Partly in Phase 1: `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy` set in `next.config.ts`; `X-Powered-By` removed. CSP and HSTS remain Phase 10. |
| Dependency audit | Run before each phase report and at launch | 1 onward | Phase 1 install reported 0 vulnerabilities. Repeat before each report. |
| CSRF | Server actions and route handlers verify origin | 2 onward | Phase 2: Next.js Server Actions check the request origin by default. `/logout` accepts POST only. Not separately tested. |

### 1a. Phase 2 account-security behavior

- **Password policy:** at least 12 characters, at most 72 UTF-8 bytes (the bcrypt input limit, so longer passwords are not silently truncated), not equal to the account email, not whitespace-only. No composition rules. Breached-password checks are **not implemented**.
- **Reset and resend responses:** the same neutral message for every well-formed email, so the response does not reveal whether an account exists. If Supabase fails to send the email, the neutral message is still shown (known limitation). Missing server configuration returns an error, because no email is sent in that case.
- **Login errors:** one generic message for every failure, so the response does not reveal which part was wrong.
- **Service-role key:** read only in `server-only` modules (`src/lib/env/server.ts`, `src/lib/supabase/admin.ts`). Never a `NEXT_PUBLIC_` variable.
- **Redirect targets:** `next` values are checked by `safeNextPath` and must be relative paths.

### 1b. Phase 3.1 profile photo decisions

- **Storage:** bucket `profile-photos` is private. No public read policy exists. The bucket's own limits are 2 MiB and the three image types.
- **Type check:** the server reads the file's first bytes and accepts only a JPEG, PNG or WebP signature. The file name and the browser's claimed type are ignored for the decision. An executable renamed to `.jpg` is refused before any storage call.
- **Size limit:** 2 MiB, checked in the form, in the server action, and by the bucket.
- **Write access:** owner only, in the user's own folder `<user id>/`. A server action also refuses any stored path outside that folder before deleting a file.
- **Read access:** short-lived signed URLs (300 seconds), created by server code under the user's session. Storage RLS limits the link to the owner's own file.
- **Public display:** decided that a public portfolio will use signed URLs created by server code for the public view, not a public bucket. Not built yet (sub-gate 3.5).
- **Known limitation:** EXIF metadata (for example GPS location and camera serial) is **not stripped** from uploaded photos. Decision needed before launch: strip metadata on the server, or document it.
- **Known limitation:** no malware scan. Recorded for Phase 10, as with resumes.

## 2. Privacy requirements

- **Purpose and consent:** Sign-up states the purpose of processing and records consent per purpose (`consents` table). Consent can be withdrawn.
- **Data minimization:** Collect only fields needed for a feature. No government identifiers (Aadhaar, PAN, passport numbers). No sensitive attributes used for matching, filtering, or scoring (see section 4).
- **Visibility:** Every profile section has a visibility setting. Default is private for personal data and off for discovery.
- **Access:** Users can read their own data and export it (Phase 3.6).
- **Correction:** Users can edit their data at any time.
- **Erasure:** Account deletion removes personal data, stored files, and the auth user. Retained records are limited to what is required, documented in section 5.
- **Data export:** JSON of the user's own records and a file list, excluding other users' data.
- **Third parties:** Each provider (Supabase, LLM provider, email, hosting, error tracking) is listed in section 6 with the data it receives.
- **Legal:** The product owner arranges legal review of the privacy notice and terms before public launch. Requirements referenced include India's Digital Personal Data Protection Act, 2023. This document is not legal advice.

## 3. AI safety requirements

- AI output is suggestion-only. Profile, evidence, status, and hiring decisions are not changed by the model.
- User confirms each suggested change before it is saved.
- Resumes, profiles, job descriptions, and web content are untrusted. Prompts delimit them as data.
- Model output is validated against Zod schemas. Unknown fields are dropped. Invalid output is not shown.
- Prompt injection tests exist for every feature that takes user-supplied text (Phase 5 onward).
- No AI component auto-rejects or auto-advances candidates.
- AI-generated text is labeled as AI-generated in the UI.
- Logs contain hashes and identifiers, not prompt bodies or resume text.

## 4. Prohibited inputs for scoring and matching

The following are not used as inputs, filters, or model features:

- Gender, sex, marital status, pregnancy or family status
- Religion, caste, ethnicity, nationality, race
- Age or date of birth (experience is measured from work history, not age)
- Photo or appearance
- Health or disability information
- Political or union affiliation
- Sexual orientation
- Financial status or salary history

Prompt templates and schemas are scanned by a test against this list. The list is reviewed before each AI phase.

## 5. Retention

| Data | Period | Status |
| --- | --- | --- |
| Account and profile | Until deletion requested | Defined |
| Applications after applicant deletion | 90 days after deletion, then permanent purge. Applicant identity and resume are removed at deletion; recruiter records are kept for the period. Provisional until legal review. | Decided, pending legal review |
| Analytics events | Open decision | Open |
| Audit logs | Open decision, minimum needed for security | Open |
| Resume files after replacement | Kept while referenced by an application, then deleted | Defined |
| AI run records | Open decision | Open |
| Backups | Per Supabase plan, documented at launch | Open |

No retention period ships without a decision recorded here and a test.

## 6. Processors and data flows

| Provider | Data | Phase |
| --- | --- | --- |
| Supabase (database, auth, storage) | All account and content data | 2 |
| LLM provider | Only the content the user asks to process, plus structured inputs. Provider chosen in Phase 5. | 5 |
| Email provider | Address and message content for notifications | 9 |
| Hosting (Vercel) | Request logs, no personal content by design | 1 |
| Error tracking | Redacted errors only | 9 or 10 |

## 7. Incident response

- A suspected exposure is treated as an incident: stop the exposure, rotate the affected key, record the timeline in `DEVELOPMENT_LOG.md`, assess notification duties with the product owner.
- Keys are rotated if committed to Git. Rewriting history alone is not sufficient.

## 8. Open decisions

1. Upload size limits for resumes and profile photos.
2. Password policy specifics.
3. Rate limiter mechanism.
4. Malware scanning approach.
5. Retention periods in section 5.
6. Whether resume text is stored after extraction.
