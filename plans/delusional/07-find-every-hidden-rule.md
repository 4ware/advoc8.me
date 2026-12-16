# 07. find every hidden rule in this project. prove each one, or show me where it breaks

Status: planned
Fit: good. `AGENTS.md` states many rules; few are enforced.

## Measured baseline

- Rules checked against the running code in this scan: **6**
- Holds: all 134 routes have a response schema, a summary and tags
- Holds: all 14 foreign keys to `client` are `onDelete: cascade`. `client_audit_log.client_id` has none on purpose, the log outlives the client
- Holds today, but **unguarded**: handlers returning a promise are `async`. Only `GET /api/health` isn't, and it returns none. Removing one `async` left all 30 team tests green
- **Open**: "a new column also goes into `snapshot.ts`". Not there: `document.sharedAt`, `sharedBy`, `fromClient`, `seenAt`; `legal_case.clientNoteAt`; `task.createdBy`. Nothing says which are left out on purpose
- **Unknown**: "lock the client before its case". The test database has a single connection, so no test can see two requests block each other
- Tool: a throwaway test that read `app.routes` and the Drizzle schema, and one changed line for the `async` rule
- Machine and input: Intel Core Ultra 5 325, 4 cores, 15 GB RAM, Linux; clean worktree of main at e8e0992, bun 1.4.5, node 26.14.0
- Date measured: 2026-12-16

## Delusional target

The prompt taken literally: every unwritten rule found and proven.

Where the target is real, and where it is not: Real for rules about routes, tables and columns, which a test can list completely. Not provable for every one; those are reported as unknown.

## Likely real gain

Estimate: 25 to 35 rules stated, most proven, a few broken.

## Steps

1. List the rules from `AGENTS.md`, code comments and tests, each as one sentence that is true or false.
2. Turn the checks above into permanent tests: routes, `async` handlers, cascades, snapshot columns with a list of deliberate exceptions.
3. Test every route with an id as a member of another Kanzlei and as a portal user: never data, always 403 or 404.
4. Test emails and the client's log for planted names, and exports for opponents.
5. Feed dates (leap days, year ends, holidays in all states) and amounts to `lib/day.ts`, `calculateDeadline()` and `calculateInvoice()` at random and check their rules.
6. Run lock order on a real Postgres with two connections (a Neon feature branch): change a deadline while its case is being closed.
7. Report each rule as proven, broken with the smallest input, or unknown.

## Risks and guardrails

- Risk: a check that only repeats the code proves nothing, and parallel tests can be flaky.
- Guardrail (from the reference file): proven only by a check that ran, with hostile input; broken rules become bug reports; checks stay in the suite.
- Rollback: the tests are additions; fixes go on their own branches.

## Effort

M to L. Access tests for 134 routes are the largest part.

## Proof to show when done

- Before: 6 rules checked, 1 unguarded, 1 open, 1 unknown
- After: the rule table with the test for each
- Test that fails on the old code: the `async` check, run on code with one `async` removed; and one per broken rule.
- Reviewer (different model) and findings: pending; must be a different model (see plan 03)

## Result (fill in after the run)

- After value:
- Real gain vs target:
- Why the gap:
- Review findings closed:
- Follow-ups:
