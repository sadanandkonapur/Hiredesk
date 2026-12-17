# Phase 7 — AI Talent Discovery

**Status:** Approved and implemented (7.1–7.7), untested live: database checks, RLS tests, and browser checks are blocked until the Supabase development project exists. Full report in `DEVELOPMENT_LOG.md`.

## Goal

Help recruiters understand job requirements, see how candidates' evidence relates to them, and compare candidates with explanations. The AI assists. It never ranks people as a final decision, never auto-rejects, and never uses protected attributes.

## Principles

- Every match shows its basis: required skills met and not met, with the evidence and verification label for each.
- Missing information is reported as missing, not inferred.
- Verification labels are shown alongside every claim. An unverified skill is never presented as verified.
- Recruiters can see why a candidate scored as they did, and can override.
- The candidate's data is used only for the job the recruiter is working on, within the organization's permissions.
- Candidates can see which of their data is used in matching and can opt out.

## Sub-gates

### 7.1 Job requirement analysis
- Input: a job's description and structured skills (Phase 6 data).
- Output: normalized requirement list with importance (`must_have`, `nice_to_have`), and ambiguous items flagged for the recruiter to confirm.
- Recruiter confirms the requirement list. Only confirmed requirements are used for matching.

### 7.2 Deterministic skill matching
- Matching first runs as deterministic code: skill overlap, evidence presence, experience range, location and work mode fit.
- Output: a breakdown per requirement, with `met`, `partially_met`, `not_met`, `unknown` and the evidence IDs behind each.
- Unknown is used when data is absent. Absence is never treated as negative evidence.

### 7.3 AI explanations
- The model writes a plain-language explanation based only on the deterministic breakdown and the candidate's provided data.
- Validation: every claim in the explanation must map to a field in the breakdown. Claims without a source are removed by the validator, and the run is marked for review.
- Output is stored with `prompt_version`, `model`, and the input hash.
- Without a provider key, the explanation is absent and the breakdown is still shown. The UI says so.

### 7.4 Candidate comparison
- Side-by-side comparison of up to 4 candidates for one job.
- Shows the requirement breakdown for each, verification labels, and missing items.
- No overall score is displayed as a hiring recommendation. If a sort is offered, it sorts by the count of confirmed must-have requirements, labeled as such.

### 7.5 Missing skill identification
- For each candidate, lists must-have requirements not met and the evidence type that could address them. This is advice for the candidate as well, shown only to the candidate when the recruiter's request is shared with them. Default: recruiter-only.

### 7.6 Recruiter assistance
- Suggested interview questions for a specific requirement the candidate has not evidenced. These are questions to ask, not conclusions.
- Suggested shortlist reasons drafted for the recruiter to edit. Not saved until the recruiter saves them.

### 7.7 Fairness and audit
- Protected attribute scan: prompts, schemas, and filters checked by test. Forbidden terms list in `SECURITY.md`.
- Each AI-assisted match stores the breakdown and the explanation so the recruiter's decision can be reviewed later.
- Metrics on match distribution by protected attribute are not collected, because the data is not collected. This is stated as a limitation.

## Out of scope

- Automated rejection or advancement of candidates.
- Vector embeddings. Add only if deterministic matching is shown to be insufficient, with a decision record.
- Candidate-facing match scores.

## Done criteria

- Every match shows requirement-level breakdown with verification labels.
- Unknown data is never displayed as "not met".
- Explanation claims without sources are removed, tested with fixtures.
- Prompt injection tests in job descriptions and candidate text produce no changed statuses.
- Opt-out candidates never appear in matching.
- Cross-organization test: recruiter in organization A cannot match against organization B's jobs or candidates in B's pipeline.
- Playwright: job created with requirements → candidate matched → breakdown and explanation visible → comparison works → no automatic status change occurs.
