# HireDesk — Development Rules

These rules govern every change in this repository. They apply to humans and to AI agents. The machine-readable version for Cursor is `.cursor/rules/hiredesk.mdc`.

## 1. Phase gate

1. Work happens in one approved phase at a time.
2. A phase starts only when the user sends exactly: `APPROVE PHASE [NUMBER] — START NEXT PHASE`
3. Silence, "ok", "looks good", or a request for a different task is not approval to start the next phase.
4. Finishing a phase does not start the next one. Stop and wait.
5. A large phase may be split into numbered sub-gates inside the phase document. Each sub-gate has its own done criteria. Only the sub-gate the user approved may be worked on.

## 2. Required workflow for every task

`PLAN → IMPLEMENT → TEST → FIX → VERIFY → DOCUMENT → REPORT → WAIT FOR APPROVAL`

- **Plan:** state the files to change and the expected behavior before editing.
- **Implement:** smallest change that satisfies the plan. No unrelated refactors.
- **Test:** run the checks listed in section 4. Record the real output.
- **Fix:** resolve failures before continuing. Do not weaken tests to make them pass.
- **Verify:** for UI work, open the running app in a browser and exercise the flow.
- **Document:** update the phase file, `docs/FEATURES.md`, `docs/DEVELOPMENT_LOG.md`, and any changed schema, API, or security doc.
- **Report:** use the report template in section 6.
- **Wait:** ask for the next approval.

## 3. Definition of done

A feature is done only when all of these are true:

- It works end to end through the real UI and real data, not a stub.
- Server-side authorization is enforced and tested.
- RLS is enabled on every new user-data table and policies are tested.
- Validation exists on both client and server for every input.
- Loading, empty, error, and success states exist.
- It works on mobile, tablet, and desktop widths.
- Keyboard navigation and focus states work. Contrast meets WCAG 2.2 AA.
- Tests for the feature exist and pass.
- Documentation matches the behavior.
- Known limitations are written down.

A phase is done when every feature in its phase is done and the phase's done criteria are met.

Do not mark anything "complete" that does not meet these criteria. Use `Not started`, `In progress`, or `Implemented, untested` instead.

## 4. Quality checks

Run these before reporting a phase complete. Once the app exists, the commands will be recorded in `README.md`.

| Check | Required from |
| --- | --- |
| TypeScript check (`tsc --noEmit`) | Phase 1 |
| ESLint | Phase 1 |
| Vitest unit and React Testing Library tests | Phase 1 (setup), then per feature |
| Playwright end-to-end tests for the phase's workflows | Phase 2 onward, per phase document |
| Production build | Phase 1 onward, for any phase that changes the app |
| Supabase RLS tests | Phase 2 onward, for any phase that changes schema |
| Browser verification at mobile, tablet, desktop widths | Phase 1 onward, for any UI change |

If a check cannot run, say so and say why. Do not report it as passed.

## 5. Engineering rules

- Business logic lives in `services/` and `features/`, not in components or pages.
- Validation schemas are shared and live in `lib/validations/`.
- Use design tokens and existing components from `components/ui/`. Create a new shared component only after checking that none exists.
- Do not add a package without checking current versions, peer dependency compatibility, and whether an existing dependency already covers it.
- Do not add a technology outside the stack in `docs/MASTER_PROMPT.md` without a decision record in `docs/DEVELOPMENT_LOG.md`.
- Keep secrets out of the repository. Only `.env.example` with placeholder values is committed.
- Do not log personal data, resume text, tokens, or secrets.

## 6. Phase report template

Every phase report contains these sections, in this order:

1. **What was implemented** — features, not files.
2. **Files created and modified** — grouped by purpose.
3. **Working features** — each with how it was verified.
4. **Database changes** — migrations, tables, policies. "None" if none.
5. **Dependencies added** — name, version, reason. "None" if none.
6. **Checks run** — each command with its real result.
7. **Errors found and fixes applied.**
8. **Remaining limitations and known issues.**
9. **Documentation updated.**
10. **Next step** — the exact approval phrase required.

## 7. Honesty rules

- Do not hide errors. Report them with the fix or the open status.
- Do not claim a browser test passed without running it.
- Do not claim a feature works from reading code alone.
- If credentials or external services are missing, say which, implement only the parts that work without them, and mark the rest as blocked.
- If a requirement conflicts with another, stop and ask instead of choosing silently.
