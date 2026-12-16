# 05. be empirical. prove it with numbers

Status: running (waiting for the last review)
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

## Result

- After value: **4 jobs** run on every pull request (lint, typecheck, tests with a coverage floor, build) in about one minute, without secrets. `main` only accepts pull requests with all four green, also from admins.
- Lint and typecheck pass on a clean checkout; both failed before.
- Coverage: the 94.31% of lines in the baseline left out files that no test loads. Counted honestly it is **91.00%** of lines and 88.55% of functions. Floors: 90.5% and 88%.
- E2E on their own Neon branch, 42 tests: 2, 1 and 0 failures in three runs, always a 5-second wait for a page the development server was still compiling. With 15 seconds: 4 of 4 runs from a cold start without a failure. An earlier run with 4 failures doesn't count, the disk was full.
- Real gain vs target: 4 gates and a floor, not "every claim". Legal correctness and speed have no gate.
- Planted faults caught: lint error, lint warning, wrong type, broken money formatting, database code in a browser page, stale lockfile, deleted tests, about 170 lines of new code without a test.
- Review (a different Claude model in a fresh session): **NOT PASS** at first. Lint let warnings through, unloaded files were invisible, and 3 of 16 planted faults in two components survived. All are fixed and the 3 faults are caught.
- Why E2E is not a gate: it needs a database and storage, so a secret, and this repository is public. Run it before merging changes users can see.
- Follow-ups: tests for `features/ai/lib/assistant.ts`, `read-text.ts` and the client tabs with little coverage; the warnings about missing `act(...)`.
