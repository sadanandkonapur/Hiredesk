# HireDesk — API

**Status:** Phase 2 endpoints are listed below. Each phase adds its endpoints here before its report.

## Phase 2: Authentication

### Route handlers

| Method | Path | Purpose | Responses |
| --- | --- | --- | --- |
| GET | `/auth/callback` | Exchanges the PKCE code from the email link for a session, then redirects to a safe `next` path (relative paths only) | 303 to `next`, or to `/login` on failure |
| POST | `/logout` | Ends the session | 303 to `/login` |

### Server Actions (`src/features/auth/actions.ts`)

Every action validates input with the shared Zod schema from `src/lib/validations/auth.ts` and returns `{ status, message, fieldErrors?, redirectTo? }`. Invalid input returns `status: "error"` with `fieldErrors`. Reset and resend messages never reveal whether an account exists.

| Action | Input schema | Notes |
| --- | --- | --- |
| `signUpAction` | `registerSchema` | Records the account and consent. Audit `account.registered` only for new accounts. |
| `signInAction` | `loginSchema` | Invalid credentials share a generic error. Unconfirmed email redirects to `/verify-email`. |
| `requestPasswordResetAction` | `forgotPasswordSchema` | Always the same neutral message for well-formed emails. Missing configuration returns an error. |
| `resetPasswordAction` | `resetPasswordSchema` | Requires a recovery session. Rejects a password equal to the account email. Signs out afterwards. |
| `resendVerificationAction` | `resendVerificationSchema` | Always the same neutral message for well-formed emails. |
| `completeOnboardingAction` | `onboardingSchema` | Requires a confirmed session. Sets `primary_role`, `full_name`, `headline`, `onboarded_at`. Zero updated rows is a failure. |

Supabase enforces Auth rate limits. Signup and login return `retryAfterSeconds` for throttled requests using the provider's retry delay or a 60-second UI cooldown. Registration and confirmation resends share a per-tab cooldown. Login and password recovery use separate timers.

## Phase 3.1: Profile core (individual workspace)

All actions in `src/features/profile/actions.ts` check the session with `getUser()`, parse input with the shared schemas in `src/lib/validations/profile.ts`, run as the signed-in user (so RLS applies), and record an audit event with codes and ids only. Nothing is returned for another user's data.

| Action | Input | Result |
| --- | --- | --- |
| `saveProfileDetailsAction` | headline, about, location, preferred locations (comma-separated), work preferences, career goals, GitHub link, portfolio link | `ok` or `error` with `fieldErrors`. Audit `profile.details_updated`. |
| `saveEducationAction` | institution, degree, field of study, start and end date, description, optional `id` (edit) | Creates or updates one entry the user owns. Audit `education.saved`. |
| `deleteEducationAction` | `{ id }` | Deletes one owned entry. Not found if no owned row matched. Audit `education.deleted`. |
| `saveWorkExperienceAction` | company, job title, location, start and end date, current-role flag, description, optional `id` | Creates or updates one owned entry. Audit `work_experience.saved`. |
| `deleteWorkExperienceAction` | `{ id }` | Deletes one owned entry. Audit `work_experience.deleted`. |
| `uploadProfilePhotoAction` | `FormData` with `photo` (JPEG, PNG or WebP, 2 MiB max) | Type from the file's bytes. Stores at `<user id>/<uuid>.<ext>`, updates `photo_path`, removes the previous owned file. Audit `profile.photo_updated`. |
| `removeProfilePhotoAction` | none | Clears `photo_path` and removes the owned file. Audit `profile.photo_removed`. |

The profile page (`/profile`) reads data through the user's session in `src/services/profile.ts`. It has no separate API route. Completion is computed by `src/lib/profile/completion.ts` from stored fields only.

### Phase 3.2 — Skills and projects (`src/features/profile/skills-projects-actions.ts`)

| Action | Purpose | Audit action |
| --- | --- | --- |
| `addCatalogSkillAction` | Add a canonical skill from `skills` with optional self-declared proficiency | `candidate_skill.added` |
| `addCustomSkillAction` | Add a custom skill (`source = 'self_reported'`, `needs_normalization = true`) | `candidate_skill.added` |
| `updateSkillProficiencyAction` | Update self-declared proficiency on an owned skill | `candidate_skill.updated` |
| `deleteCandidateSkillAction` | Remove an owned technical/domain skill | `candidate_skill.deleted` |
| `addSoftSkillAction` | Add a self-reported soft skill | `soft_skill.added` |
| `deleteSoftSkillAction` | Remove an owned soft skill | `soft_skill.deleted` |
| `saveProjectAction` | Create or update an owned project (title, role, dates, technologies, links, visibility) | `project.saved` |
| `deleteProjectAction` | Delete an owned project | `project.deleted` |

The skills and projects page (`/skills`) reads through the user's session in `src/services/skills-projects.ts`.

### Phase 3.3 — Resume management (`src/features/resumes/actions.ts`)

| Action | Purpose | Audit action |
| --- | --- | --- |
| `uploadResumeAction` | Validate PDF/DOCX byte signature and 5 MiB limit, store in private `resumes` bucket, insert row | `resume.uploaded` |
| `replaceResumeAction` | Upload replacement file, update row, remove previous owned storage object | `resume.replaced` |
| `setPrimaryResumeAction` | Switch the user's primary resume | `resume.primary_changed` |
| `deleteResumeAction` | Delete resume row and remove owned storage object | `resume.deleted` |
| `getResumeDownloadUrlAction` | Verify ownership and return a 120 s signed URL | — |

The resumes page (`/resumes`) reads through the user's session in `src/services/resumes.ts`.

### Phase 3.4 — Proof-of-Work Passport (`src/features/evidence/actions.ts`)

| Action | Purpose | Audit action |
| --- | --- | --- |
| `saveEvidenceAction` | Create or update an owned evidence entry and its linked skills (`verification_status` is always `unverified`) | `evidence.saved` |
| `deleteEvidenceAction` | Delete an owned evidence entry | `evidence.deleted` |

No UI path or Server Action can set `verification_status` to `link_checked` or `verified`. `setEvidenceVerificationStatusServerOnly` in `src/services/evidence.ts` is server-only and not exposed in Phase 3.4.

The passport list (`/evidence`) and detail (`/evidence/[id]`) pages read through the user's session in `src/services/evidence.ts`.

### Phase 3.5 — Public portfolio and sharing (`src/features/portfolio/actions.ts`)

| Action | Purpose | Audit action |
| --- | --- | --- |
| `savePortfolioSettingsAction` | Save handle, `public_profile` flag, and per-section visibility toggles (`show_about`, `show_skills`, `show_projects`, `show_evidence`) | `portfolio.settings_updated` |

Public portfolio reads at `/p/[handle]` use the restricted Postgres RPC `public.get_public_portfolio(p_handle)` via `src/services/portfolio.ts`, returning only explicit public columns and never reading `resumes`, email, phone, or private entries.

### Phase 3.6 — Privacy, export, and deletion (`src/features/privacy/actions.ts`, `src/app/api/account/export/route.ts`)

| Action / Endpoint | Purpose | Audit action |
| --- | --- | --- |
| `savePrivacySettingsAction` | Update `public_profile`, `discoverable_for_recruiters`, `discoverable_for_collaborators` | `privacy.settings_updated` |
| `withdrawConsentAction` | Mark an active consent record as withdrawn (`withdrawn_at = now()`) | `consent.withdrawn` |
| `deleteAccountAction` | Require exact `DELETE` confirmation; remove owned storage files, write non-personal audit event, delete auth user via service role | `account.deleted` |
| `GET /api/account/export` | Return `application/json` attachment of the signed-in user's own records and file list (`Cache-Control: no-store`, `401` if unauthenticated) | `account.exported` |

### Phase 4 — Opportunity Radar (`src/features/opportunities/actions.ts`)

| Action | Purpose | Audit action |
| --- | --- | --- |
| `toggleSaveOpportunityAction` | Save or unsave a published opportunity | — |
| `applyToOpportunityAction` | Idempotent application submission with resume path snapshot, event, and notification | `application.submitted` |
| `withdrawApplicationAction` | Withdraw an owned application, append event, create notification | `application.withdrawn` |
| `markNotificationReadAction` | Mark an owned notification as read (`read_at = now()`) | — |

### Phase 5 — AI Career Twin (`src/features/ai/actions.ts`)

| Action | Purpose |
| --- | --- |
| `runProfileImprovementAction` | Propose headline/about improvements from confirmed profile (returns `unavailable` when `LLM_API_KEY` is unset) |
| `runSkillGapAction` | Compare confirmed skills/evidence against a target role description |
| `runCareerRoadmapAction` | Propose ordered roadmap steps with reasons and suggested evidence types |
| `runJobAnalysisAction` | Summarize pasted job description into required/preferred skills, seniority signal, and missing info |
| `runInterviewPrepAction` | Generate practice questions tied to target role and confirmed skills |
| `runInterviewFeedbackAction` | Advisory feedback on clarity, relevance, and missing points |
| `runResumeImprovementAction` | Suggest bullet wording improvements; drops any suggestion lacking `source_fact` |

### Phase 6.1 — Organizations and membership (`src/features/organizations/actions.ts`)

| Action | Purpose | Audit action |
| --- | --- | --- |
| `createOrganizationAction` | Register an organization (`verification_status = 'unverified'`) and add creator as `owner` | `organization.created` |
| `inviteMemberAction` | Create a single-use, 7-day hashed invitation token (owners/admins only) | `organization.invitation_created` |
| `acceptInvitationAction` | Verify signed-in user's verified email matches invite email, add membership, mark accepted | `organization.invitation_accepted` |
| `updateOrganizationProfileAction` | Update organization name, website, description (owners/admins only) | `organization.profile_updated` |
| `changeMemberRoleAction` | Change a member's role according to the role permission matrix | `organization.member_role_changed` |
| `removeMemberAction` | Remove a member from an organization (cannot remove owner) | `organization.member_removed` |
| `revokeInvitationAction` | Revoke a pending invitation (owners/admins only) | `organization.invitation_revoked` |
| `saveOrgJobAction` | Create or update an organization job draft (owners/admins/recruiters) | `job.draft_saved` |
| `publishOrgJobAction` | Publish a job draft (requires verified organization) | `job.published` |
| `closeOrgJobAction` | Close a published job while preserving applications | `job.closed` |
| `approveOrganizationAdminAction` | Platform admin approves an organization for job publishing | `organization.verified_by_admin` |

## Conventions (planned)

- Most mutations use Server Actions called from forms. Route Handlers are used for file downloads, exports, webhooks, and scheduled job entry points.
- Route Handlers return JSON with a consistent shape:
  - Success: `{ "data": ... }`
  - Error: `{ "error": { "code": "string", "message": "safe message for the user" } }`
- Status codes: `401` unauthenticated, `403` authenticated but not permitted, `404` not found or not visible (used to avoid revealing existence), `422` validation error, `429` rate limited, `500` unexpected.
- Inputs are validated with Zod. Unknown fields are rejected.
- List endpoints are paginated with a page size limit of 50. Cursor pagination is preferred for large tables.
- Every endpoint documents: method, path, auth requirement, permission rule, request schema, response schema, and error codes.

## Endpoints

None yet.

## Entry template

```text
### METHOD /path
Phase: n
Auth: anonymous | authenticated | role
Permission: rule and where enforced
Request: Zod schema name
Response: shape
Errors: codes
Tests: test file names
```
