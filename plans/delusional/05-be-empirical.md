# 05. be empirical. prove it with numbers

Status: planned
Fit: good. Checks exist, but nothing runs them.

## Measured baseline

- Checks that run automatically on a pull request: **0**. There is no `.github/workflows`, PR 26 reports no status checks, and `main` is not protected
- `bunx eslint` on `main`: **fails**, 1 error (`tests/jest-dom.d.ts:6`)
- `bunx tsc --noEmit` on a clean checkout: **fails** (`Cannot find name 'PageProps'`); passes after a build has created the types
- `bun test`: 579 pass, 0 fail, in three of three runs. 57 warnings about missing `act(...)` in one run
- Coverage (`bun test --coverage`): 89.44% of functions, 94.31% of lines. Lowest lines: `pdf-preview.tsx` 5.56%, `lib/pdf.ts` 9.09%, `portal-own-data.tsx` 15.00%, `ai/lib/assistant.ts` 16.33%, `read-text.ts` 30.12%. Files no test loads are not counted
- E2E: 15 files, **not run**. They write to the database in `.env`
- Machine and input: Intel Core Ultra 5 325, 4 cores, 15 GB RAM, Linux; clean worktree of main at e8e0992, bun 1.4.5, node 26.14.0
- Date measured: 2026-12-16

## Delusional target

The prompt taken literally: every claim has a number and a gate that can fail.

Where the target is real, and where it is not: Real for lint, types, tests, build and coverage. Not for legal correctness, which needs a lawyer.

## Likely real gain

Estimate: from 0 to 5 automatic gates, each shown to catch a planted fault.

## Steps

1. Fix the lint error. Make `typecheck` create the route types first (`next typegen`; check the installed docs in `node_modules/next/dist/docs/`).
2. Add a GitHub workflow with lint, typecheck, test and build, using placeholder secrets. Run plan 01 first, or each run waits about 277 s for tests.
3. Plant one fault per gate on a scratch branch and save the red runs.
4. Add a coverage floor at the measured value, and tests for `portal-own-data.tsx` and the states of the PDF preview.
5. Run the E2E tests on their own Neon branch, count passes over three runs, then decide whether they become a gate.
6. You decide whether `main` requires green checks.

## Risks and guardrails

- Risk: a flaky gate gets ignored, and CI could get hold of real credentials.
- Guardrail (from the reference file): every gate must be able to fail (planted fault); thresholds come from measured data and are not tuned to pass.
- Rollback: delete the workflow file.

## Effort

S for the first three steps, M with E2E.

## Proof to show when done

- Before: 0 gates; lint and clean typecheck red
- After: a green run on `main` and one red run per planted fault
- Test that fails on the old code: the planted faults: each gate must go red.
- Reviewer (different model) and findings: pending; must be a different model (see plan 03)

## Result (fill in after the run)

- After value:
- Real gain vs target:
- Why the gap:
- Review findings closed:
- Follow-ups:
