# HireDesk — Database Schema (Design)

**Status:** Design only. Nothing is migrated. Each table is created in the phase listed. Changes to this document are made before the migration that changes the schema.

## 1. Conventions

- Primary keys: `uuid`, generated with `gen_random_uuid()`. `auth.users` keeps its own IDs.
- Timestamps: `created_at` as `timestamptz`, default `now()`, on every table. `updated_at` is added to every table whose rows are edited in place, maintained by trigger. Append-only tables do not have `updated_at`: `audit_logs`, `application_events`, `analytics_events`, `job_runs`. Join tables with a composite primary key may omit `created_at` when no event time is needed.
- Foreign keys: named `<entity>_id`. Deletion behavior is stated for every foreign key.
- Enumerations: Postgres `enum` types for stable values, or `text` with a `CHECK` constraint for values that change often.
- Money: none in v1.
- Personal data is listed in section 8. Each personal column gets `COMMENT ON COLUMN ... IS 'personal'` in the migration that creates it. Export and deletion code uses section 8 as its source. A test in Phase 2 checks that the comments and section 8 match.
- Every user-data table has RLS enabled in the same migration that creates it. Policies are written with the table.
- Indexes are created for every foreign key used in a filter or join, and for each search or sort path.

## 2. Ownership and isolation model

| Data type | Owner column | Access |
| --- | --- | --- |
| Personal profile data | `user_id` or `id` = `auth.users.id` | Owner. Recruiters see only what the application and public rules allow. |
| Organization data | `organization_id` | Members, by role |
| Application data | `applicant_id` and the opportunity's `organization_id` | Applicant, and organization members for that opportunity |
| Platform content | None, or `created_by` | Public when published, platform admin for management |

## 3. Entity list

### Phase 2: identity and compliance
| Table | Key columns | Notes |
| --- | --- | --- |
| `profiles` | `id` PK → `auth.users.id` ON DELETE CASCADE, `platform_role`, `primary_role`, `full_name`, `headline`, `onboarded_at`, `about`, `location`, `preferred_locations` text[], `work_preferences` text[] (`remote`, `hybrid`, `on_site`), `career_goals`, `github_url`, `portfolio_url`, `photo_path`, `created_at`, `updated_at` | Created by trigger on signup. `platform_role` changed only by service role. `onboarded_at` added in Phase 2 (not in the original design): set when onboarding completes. Phase 3.1 added `about`, `location`, `preferred_locations`, `work_preferences`, `career_goals`, `github_url`, `portfolio_url` and `photo_path` (migration 0002). Users may update the editable columns only (column grant). `platform_role` is never granted. `photo_path` is the storage object path `<user id>/<file>`. |
| `consents` | `id`, `user_id` → `profiles.id` CASCADE, `purpose`, `version`, `granted_at`, `withdrawn_at`, `updated_at` | Records what the user agreed to and when. Signup inserts the `account` consent in the trigger when the privacy notice version is present. `updated_at` added in Phase 2 to follow the in-place-edit convention. |
| `audit_logs` | `id`, `actor_id` nullable → `profiles.id` SET NULL, `action`, `entity_type`, `entity_id`, `metadata` jsonb (no personal content), `created_at` | Append-only by policy. |

### Phase 3: individual identity
| Table | Key columns | Notes |
| --- | --- | --- |
| `educations` | `id`, `user_id` CASCADE, `institution`, `degree`, `field_of_study`, `start_date`, `end_date`, `description`, `created_at`, `updated_at` | `personal`. Built in Phase 3.1 (migration 0002). Deviations: `field` is named `field_of_study`; `description` added; `visibility` is not added yet and arrives with sub-gate 3.6. Until then every row is visible only to its owner (RLS). |
| `work_experiences` | `id`, `user_id` CASCADE, `company`, `job_title`, `location`, `start_date`, `end_date`, `is_current`, `description`, `created_at`, `updated_at` | `personal`. Built in Phase 3.1 (migration 0002). Deviations: `title` is named `job_title`; `location` and `is_current` added; `visibility` arrives with sub-gate 3.6. Check: `end_date` is empty when `is_current` is true. |
| `profile photo bucket` | Storage bucket `profile-photos`, private, 2 MiB limit, `image/jpeg`, `image/png`, `image/webp` only | Owner-only storage policies on the user's folder `<user id>/`. Reads use short-lived signed URLs. Built in Phase 3.1. |
| `skills` | `id`, `name`, `slug` unique, `category`, `is_active`, `created_at` | Canonical catalog. Seeded (40 skills) in Phase 3.2 (migration 0003). Read-only for authenticated users. |
| `candidate_skills` | `id`, `user_id` CASCADE, `skill_id` nullable RESTRICT, `custom_name` nullable, `proficiency` nullable, `source` (`self_reported`), `needs_normalization`, `created_at`, `updated_at` | `personal`. Built in Phase 3.2 (migration 0003). Check: either `skill_id` (catalog) or `custom_name` (`needs_normalization = true`). Partial unique indexes per user. |
| `soft_skills` | `id`, `user_id` CASCADE, `name`, `source` (`self_reported`), `created_at`, `updated_at` | `personal`. Built in Phase 3.2 (migration 0003). Stored separately, self-reported. Unique (`user_id`, `lower(name)`). |
| `projects` | `id`, `user_id` CASCADE, `title`, `description`, `role`, `start_date`, `end_date`, `technologies` text[], `links` jsonb, `visibility` (`private`/`public`), `created_at`, `updated_at` | `personal`. Built in Phase 3.2 (migration 0003). Links validated as http or https. Owner-only RLS until public portfolio in 3.5. |
| `resumes` | `id`, `user_id` CASCADE, `storage_path` unique, `original_filename`, `mime_type`, `byte_size`, `sha256`, `is_primary`, `status` (`stored`), `created_at`, `updated_at` | `personal`. Built in Phase 3.3 (migration 0004). Private bucket `resumes` (5 MiB, PDF/DOCX). Partial unique index for one primary per user. Owner-only RLS and storage policies. |
| `evidence` | `id`, `user_id` CASCADE, `title`, `description`, `evidence_type`, `url` nullable, `storage_path` nullable, `occurred_on` date, `source`, `verification_status` default `unverified`, `verified_by` nullable, `verified_at` nullable, `visibility`, `created_at`, `updated_at` | `personal`. Built in Phase 3.4 (migration 0005). Check: at least one of `url` or `storage_path`. Check: `verified_by` and `verified_at` present only if status is `verified`. Authenticated users cannot update `verification_status`, `verified_by`, or `verified_at`. |
| `evidence_skills` | `evidence_id` CASCADE, `skill_id` RESTRICT | Composite PK. Built in Phase 3.4 (migration 0005). Owner-only RLS via `evidence`. |
| `certifications` | `id`, `user_id` CASCADE, `name`, `issuer`, `issued_on`, `credential_url`, `visibility` | Stored as user-reported. Verification is evidence, not a separate status. |
| `achievements` | `id`, `user_id` CASCADE, `title`, `description`, `achieved_on` | User-reported. |
| `profile_settings` | `user_id` PK CASCADE, `handle` unique nullable, `public_profile`, `show_about`, `show_skills`, `show_projects`, `show_evidence`, `discoverable_for_recruiters`, `discoverable_for_collaborators`, `timezone` default `Asia/Kolkata`, `created_at`, `updated_at` | `personal`. Built in Phase 3.5 (migration 0006). Defaults off for public profile and discovery flags. Public reads go exclusively through `get_public_portfolio(p_handle)`. |

### Phase 4: opportunities and applications
| Table | Key columns | Notes |
| --- | --- | --- |
| `opportunities` | `id`, `kind`, `title`, `summary`, `description`, `organization_id` nullable → `organizations.id` RESTRICT, `status`, `work_mode`, `locations` text[], `experience_min_years`, `experience_max_years`, `compensation_text`, `deadline`, `published_at`, `is_sample` default false, `created_by` → `profiles.id` SET NULL, `search_vector` tsvector | One table for jobs and programs. Check: `published_at` set when `status` is `published`. Check: `experience_min_years <= experience_max_years`. |
| `opportunity_skills` | `opportunity_id` CASCADE, `skill_id` RESTRICT, `required` boolean | Composite PK. |
| `saved_opportunities` | `user_id` CASCADE, `opportunity_id` CASCADE, `created_at` | Unique pair. |
| `applications` | `id`, `opportunity_id` RESTRICT, `applicant_id` nullable → `profiles.id` SET NULL, `status`, `cover_note` nullable, `resume_id` nullable → `resumes.id` SET NULL, `resume_storage_path` (snapshot), `submitted_at`, `withdrawn_at`, `deletion_due_at` nullable | Unique (`opportunity_id`, `applicant_id`). Check: status enum. Check: `applicant_id` may be NULL only when `deletion_due_at` is set. On applicant account deletion, see section 4. |
| `application_events` | `id`, `application_id` CASCADE, `from_status`, `to_status`, `actor_id` SET NULL, `note` nullable, `created_at` | Append-only by policy. |
| `notifications` | `id`, `recipient_id` CASCADE, `type`, `title`, `body`, `link`, `read_at`, `created_at` | Index on (`recipient_id`, `read_at`). |

### Phase 5: AI
| Table | Key columns | Notes |
| --- | --- | --- |
| `ai_runs` | `id`, `user_id` CASCADE, `feature`, `prompt_version`, `model`, `input_hash`, `status`, `output_json` jsonb (validated only), `error_code`, `created_at`, `completed_at` | Unique in-flight index on (`user_id`, `feature`, `input_hash`) where status is `queued` or `running`. |
| `ai_suggestions` | `id`, `run_id` CASCADE, `user_id` CASCADE, `target`, `proposed_value_json`, `source_excerpt` nullable, `status`, `decided_at` | Accepted changes applied by services, not by the model. |
| `career_plans` | `id`, `user_id` CASCADE, `goal`, `created_at` | |
| `career_plan_steps` | `id`, `plan_id` CASCADE, `position`, `description`, `reason`, `suggested_evidence_type`, `completed_at` | |
| `recommendations` | `id`, `user_id` CASCADE, `opportunity_id` CASCADE, `basis_json` (rule matches and misses), `explanation` nullable, `dismissed_at`, `created_at` | Unique (`user_id`, `opportunity_id`). |

### Phase 6: organizations and recruiting
| Table | Key columns | Notes |
| --- | --- | --- |
| `organizations` | `id`, `name`, `slug` unique, `website`, `description`, `logo_path`, `verification_status` default `unverified`, `approval_status` default `pending`, `created_by` SET NULL | Posting requires `approval_status` `approved` (decision D3). |
| `organization_members` | `organization_id` CASCADE, `user_id` CASCADE, `role`, `status`, `joined_at` | Unique pair. A deferred constraint trigger rejects any change that leaves an organization without an active owner, so the rule holds even if application code has a bug. Tested in Phase 6.1. |
| `organization_invitations` | `id`, `organization_id` CASCADE, `email`, `role`, `token_hash` unique, `expires_at`, `accepted_at`, `revoked_at`, `invited_by` SET NULL | Token stored hashed. |
| `recruiter_notes` | `id`, `application_id` CASCADE, `author_id` SET NULL, `body`, `created_at` | Not visible to applicant. |
| `interviews` | `id`, `application_id` CASCADE, `organization_id` → `organizations.id` RESTRICT, `scheduled_at` timestamptz, `duration_minutes`, `format`, `location_or_link`, `status`, `created_by` SET NULL | Stored in UTC. |
| `interview_participants` | `interview_id` CASCADE, `user_id` CASCADE | Composite PK. |
| `interview_feedback` | `id`, `interview_id` CASCADE, `author_id` SET NULL, `outcome`, `notes`, `created_at` | Organization members only. |

### Phase 8: community
| Table | Key columns | Notes |
| --- | --- | --- |
| `connections` | `id`, `requester_id` CASCADE, `addressee_id` CASCADE, `status`, `created_at`, `responded_at` | Unique on unordered pair (expression index on least and greatest). Check: requester differs from addressee. |
| `blocks` | `blocker_id` CASCADE, `blocked_id` CASCADE, `created_at` | Composite PK. |
| `mentorship_requests` | `id`, `mentee_id` CASCADE, `mentor_id` CASCADE, `message` (length-limited), `status`, `created_at` | |
| `teams` | `id`, `name`, `description`, `visibility`, `created_by` SET NULL | |
| `team_members` | `team_id` CASCADE, `user_id` CASCADE, `role`, `status` | Composite PK. |
| `team_invitations` | `id`, `team_id` CASCADE, `invitee_id` CASCADE, `status`, `created_at` | |
| `communities` | `id`, `name`, `slug` unique, `description`, `created_by` SET NULL | |
| `community_members` | `community_id` CASCADE, `user_id` CASCADE, `joined_at` | Composite PK. |
| `reports` | `id`, `reporter_id` SET NULL, `target_type`, `target_id`, `reason_code`, `details`, `status`, `reviewed_by` SET NULL, `reviewed_at`, `created_at` | Reporter identity hidden from target. |

### Phase 9: analytics and jobs
| Table | Key columns | Notes |
| --- | --- | --- |
| `analytics_events` | `id`, `actor_id` SET NULL, `event_name`, `entity_type`, `entity_id`, `occurred_at`, `properties` jsonb (allowlisted keys) | Retention job applies. |
| `profile_snapshots` | `user_id` CASCADE, `snapshot_date`, `completion_percent` | Unique (`user_id`, `snapshot_date`). |
| `job_runs` | `id`, `job_name`, `status`, `started_at`, `finished_at`, `items_processed`, `error_code` | No personal data. |

## 4. Deletion and retention

| Event | Behavior |
| --- | --- |
| User deletes account | Auth user removed by service role. Profile and owned personal rows cascade. Stored files under the user's prefix are deleted. Audit entries keep `actor_id` null. For applications (from Phase 4): the account is removed, and each application the user made is kept, not deleted. Set `applicant_id` to NULL, set `resume_id` and `resume_storage_path` to NULL and delete the stored file, clear `cover_note`, and set `deletion_due_at` to 90 days after deletion. Recruiter notes, application events, interviews, and feedback stay attached to the kept application. When `deletion_due_at` passes, a purge job deletes the application and everything that cascades from it. |
| Organization deleted | Blocked while opportunities or applications exist. Owner may close and archive instead. |
| Opportunity deleted | Blocked when applications exist. Otherwise allowed for drafts. |
| Application withdrawn | Status changes and an event is written. Row kept. |
| Resume replaced | Old file kept while any application references the snapshot. Otherwise deleted by a retention job in Phase 9. |
| Analytics events | Deleted or aggregated after the retention period in `SECURITY.md`. |

The exact retention periods are decided before Phase 3 and recorded in `SECURITY.md`. No deletion behavior ships without a test.

## 5. Row Level Security principles

- Enabled on every table in `public` that holds user or organization data.
- Default deny: no policy means no access.
- Owner policies use `auth.uid()`.
- Membership policies use `security definer` helper functions with a fixed `search_path`, executed against `organization_members`.
- Public reads are explicit policies on published rows only.
- Write policies check both ownership and state (for example, a closed opportunity cannot receive applications).
- Service role bypasses RLS and is used only as stated in `ARCHITECTURE.md`.
- Each policy has a test.

## 6. Seed data

- Skills catalog: a curated list, marked as system data.
- The live opportunities migration closes legacy samples and prevents republishing them. Public reads, saves and applications require an open listing from a verified organization. Deadlines include the full UTC date.
- Test users: created by a script for development only. Passwords are not committed.
- Seed does not create real personal data.

## 7. Open questions before Phase 3

1. ~~Exact retention period for applications after account deletion.~~ Resolved: 90 days after deletion, provisional until legal review. See section 4.
2. Whether `evidence.url` is checked by a server job in v1 or only stored.
3. Whether resume text is stored after extraction (Phase 5) or discarded after review.

## 8. Personal data register

Source of truth for export and deletion code. Every listed column gets a `personal` column comment in its migration. Columns not listed here hold no personal data. Identifiers such as `user_id` count as personal because they link to a person.

| Table | Personal columns | Added in |
| --- | --- | --- |
| `profiles` | `full_name`, `headline`, `id` | 2 |
| `consents` | `user_id`, `purpose`, `granted_at`, `withdrawn_at` | 2 |
| `educations` | all content columns | 3.1 |
| `work_experiences` | all content columns | 3.1 |
| `candidate_skills` | `user_id`, `proficiency` | 3.2 |
| `soft_skills` | `user_id`, `name` | 3.2 |
| `projects` | all content columns | 3.2 |
| `resumes` | `user_id`, `storage_path`, `original_filename`, `sha256` | 3.3 |
| `evidence` | `user_id`, `title`, `description`, `url`, `storage_path` | 3.4 |
| `evidence_skills` | `evidence_id` (linked to a person through `evidence`) | 3.4 |
| `certifications` | all content columns | 3.4 |
| `achievements` | all content columns | 3.4 |
| `profile_settings` | `user_id`, `handle`, `timezone` | 3.5 |
| `saved_opportunities` | `user_id` | 4.3 |
| `applications` | `applicant_id`, `cover_note`, `resume_id`, `resume_storage_path` | 4.4 |
| `application_events` | `actor_id`, `note` | 4.5 |
| `notifications` | `recipient_id`, `title`, `body` | 4.6 |
| `ai_runs` | `user_id`, `input_hash`, `output_json` | 5.1 |
| `ai_suggestions` | `user_id`, `proposed_value_json`, `source_excerpt` | 5.1 |
| `career_plans` | `user_id`, `goal` | 5.5 |
| `career_plan_steps` | `description`, `reason` | 5.5 |
| `recommendations` | `user_id`, `explanation` | 5.6 |
| `organization_members` | `user_id` | 6.1 |
| `organization_invitations` | `email` | 6.1 |
| `recruiter_notes` | `author_id`, `body` | 6.5 |
| `interview_participants` | `user_id` | 6.7 |
| `interview_feedback` | `author_id`, `notes` | 6.7 |
| `connections` | `requester_id`, `addressee_id` | 8.1 |
| `blocks` | `blocker_id`, `blocked_id` | 8.1 |
| `mentorship_requests` | `mentee_id`, `mentor_id`, `message` | 8.2 |
| `team_members` | `user_id` | 8.3 |
| `team_invitations` | `invitee_id` | 8.3 |
| `community_members` | `user_id` | 8.6 |
| `reports` | `reporter_id`, `details` | 8.7 |
| `analytics_events` | `actor_id` | 9.1 |
| `profile_snapshots` | `user_id`, `completion_percent` | 9.1 |

Not listed, by design: `audit_logs` (actor identifier is pseudonymous and the metadata excludes personal content), `job_runs`, `skills`, `opportunities`, `opportunity_skills`, `organizations`, `interviews` (scheduling data only, linked to people through participants), `teams`, `communities`. Revisit this list whenever a column is added.
