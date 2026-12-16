# 09. turn every bug we fixed into a test that fails on the old code

Status: planned
Fit: partial. The history hardly records fixes.

## Measured baseline

- Commits named as a fix: **0 of 31** non-merge commits. One message mentions one (f5b121e, missing page numbers in PDF letters). GitHub issues: 0
- Past bugs therefore come from code comments and `AGENTS.md`. Put back so far: **6**, caught: **5**
- Caught: page number placed with `bottom` in the letter, the invoice and the report; Eden turning text into dates; saving the same timer twice
- **Not caught**: a handler without `async` (30 of 30 team tests still pass). `AGENTS.md` says it answers 422 once bundled by Next and that `bun test` doesn't show it
- Tool: one changed line each in a throwaway worktree, then `bun test` on the files concerned
- Machine and input: Intel Core Ultra 5 325, 4 cores, 15 GB RAM, Linux; clean worktree of main at e8e0992, bun 1.4.5, node 26.14.0
- Date measured: 2026-12-16

## Delusional target

The prompt taken literally: a failing-on-old-code test for every bug ever fixed.

Where the target is real, and where it is not: Real for every bug that is written down. Bugs fixed inside the large feature commits without a note are lost.

## Likely real gain

Estimate: 10 to 15 known bugs, all guarded except those that only appear in a real build or against a real service.

## Steps

1. Complete the list from comments and `AGENTS.md`: errors matched by their `code`, column names in subqueries (`qualified()`), formulas in CSV files, a late answer after an upload, unfinished reminders, deadlocks.
2. Put each bug back, run its tests and save the output.
3. Write a test wherever none fails. For `async`, check the handlers directly (shared with plan 07) and send one request to a real build.
4. Confirm each new test fails with the bug and passes without.
5. Add to `AGENTS.md`: a fix gets its own `hotfix/` commit and a test that failed before it.

## Risks and guardrails

- Risk: tests that check the wording of the code instead of its behaviour.
- Guardrail (from the reference file): save the failing output; test the cause; no flaky tests; list what can't be reproduced and why.
- Rollback: the tests are additions.

## Effort

S to M. The method already works.

## Proof to show when done

- Before: 5 of 6 caught
- After: a table: bug, test, output with the bug, output without
- Test that fails on the old code: all of them, by definition.
- Reviewer (different model) and findings: pending; must be a different model (see plan 03)

## Result (fill in after the run)

- After value:
- Real gain vs target:
- Why the gap:
- Review findings closed:
- Follow-ups:
