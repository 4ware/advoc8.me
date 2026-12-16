# 01. make this 100x faster

Status: done for the tests (latency open)
Fit: good. One cost dominates the test suite, and the fix was tried out.

## Measured baseline

- Test suite (`bun test`, 579 tests in 79 files): 277.1 s, 252.6 s, 316.5 s; median **277.1 s**
- `createTestDb()`: median **703 ms** (n=8). 14 test files call it, 13 of them before every test; it starts a new Postgres and runs 14 migrations
- Production build (`bun run build`): 20.0 s, 19.6 s. Typecheck (`bunx tsc --noEmit --incremental false`): 7.3 s, 6.9 s. Lint (`bunx eslint`): 6.8 s, 6.3 s
- Browser JavaScript in `.next/static`: 2,596,623 bytes uncompressed over all pages; largest chunk 525,665 bytes
- Page and API latency with a real database: not measurable yet. It needs a seeded Neon branch, never production
- Machine and input: Intel Core Ultra 5 325, 4 cores, 15 GB RAM, Linux; clean worktree of main at e8e0992, bun 1.4.5, node 26.14.0
- Date measured: 2026-12-16

## Delusional target

The prompt taken literally: 277.1 s of tests down to 2.8 s, the build down to 0.2 s.

Where the target is real, and where it is not: Real for resetting the test database (703 ms to a 19 ms truncate, about 37x). Not real for the whole suite, the build or the app.

## Likely real gain

Measured in a throwaway trial, not merged: one shared database, emptied between tests, gave 44.0 s and 43.1 s with all 579 passing (about 6x). With `--parallel=4` as well: 33.9 s and 34.5 s (about 8x). Parallel alone, on today's code: 110.6 s. Build, typecheck and lint: no gain expected. Bundle: unknown until step 5.

## Steps

1. Re-run the baseline three times.
2. Change `tests/db.ts`: migrate once per process, then `truncate ... restart identity cascade` before each test. Check: all 579 tests pass.
3. Give the test that drops the `member` table (`features/auth/api/auth.test.ts:77`) its own database. Without that, 26 later tests failed in the trial.
4. Use `bun test --parallel=4` in the `test` script. Check: five runs in a row without a failure.
5. See which library makes up the 525,665-byte chunk and which routes load it. Load it on demand only if it isn't needed at first.
6. Seed a Neon feature branch and measure p50 and p95 of `/clients`, `/cases`, `/tasks`, `/controlling`. Plan server work only from those numbers. 18 foreign keys have no leading index: a lead, not a finding.
7. Update the test section of `README.md`.

## Risks and guardrails

- Risk: A shared database lets state leak between tests and hide real failures.
- Guardrail (from the reference file): same input, machine and command before and after; tests stay green; gains are reported per metric.
- Rollback: revert the commit to `tests/db.ts`; the app isn't touched until step 5.

## Effort

S for steps 1 to 4, M for steps 5 and 6.

## Proof to show when done

- Before: median 277.1 s
- After: three runs of `bun run test`, with the pass count
- Test that fails on the old code: a new test that writes a row, calls `createTestDb()` again and finds every table empty. It guards the new approach; a speed-up has no failing test on old code, the timing is the proof.
- Reviewer (different model) and findings: pending; must be a different model (see plan 03)

## Result

- After value: median **22.0 s** for `bun run test` when merged (8 runs, 0 failed); 30 of 30 further runs passed. Of three random file orders, one failed (see "Found after merging").
- Real gain vs target: about 13x on the test suite, not 100x. Build, typecheck, lint and the app are unchanged.
- Why the gap: what is left is the tests' own work, such as password hashing and rendering.
- Review (a different Claude model in a fresh session, not another model family): **NOT PASS** on the first version. About one run in three failed, because a test that clicks a download moved the fake browser to another address and broke the next file of the same process. 18 runs by the author had missed it.
- Review findings closed: the cause is fixed in `tests/setup.ts`; `tests/setup.test.ts` fails on the old setup. Spies are restored in `afterEach`, and the docs are corrected. Second review: **PASS**, with 10 parallel runs and 5 random orders by the reviewer, all clean.
- Found after merging: `tests/setup.test.ts` itself depended on the order of the files; fixed with plan 05. A test also ran into its 5-second limit while the computer was swapping, so tests now get 20 seconds. Scratch copies of this work, kept in memory under `/tmp`, added to that shortage.
- Also found: with `--parallel` alone, each file started its own database and one in five runs timed out. The database now starts on import, once per worker.
- Bundle: the 525,665-byte chunk is PDF.js, loaded only on demand. Nothing to do.
- Follow-ups: page and API latency on a seeded Neon branch (not measured); one run took 65.7 s, which did not happen again and is unexplained.
