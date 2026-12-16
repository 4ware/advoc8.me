# Ten delusional prompts: plans

Planned on 2026-12-16 with the `delusional-prompts` skill. Plans 01 and 05
have been run, the others have not. "Likely real gain" is an estimate unless it says measured.

## Scan

- **Stack:** Next.js 16.4.6, React 19, Elysia with Eden, Drizzle on Neon Postgres, Better Auth, Bun 1.4.5.
- **Size:** 768 files in git; 51,281 lines of TypeScript, of which 10,355 are unit and integration tests (79 files) and 1,511 E2E (15 files). 134 API routes outside auth, 45 tables.
- **Build:** `bun run build`, 20.0 s and 19.6 s, passes.
- **Tests:** `bun test`, 579 pass, 0 fail, in three of three runs; median 277.1 s. E2E not run, because it writes to the database in `.env`.
- **Clean checkout of `main`:** lint **fails** (1 error), typecheck **fails** until a build has created the route types.
- **Automation:** no CI, no benchmarks, no branch protection. Coverage 89.44% of functions, 94.31% of lines.
- **History:** 56 commits, 25 merged pull requests without a review, none open, no issues. Flaky tests: none seen in three runs.
- **What matters most:** deadlines, confidentiality between Kanzleien and clients, correct invoices. Taken from `AGENTS.md`; correct it if that is wrong.
- **Machine:** Intel Core Ultra 5 325, 4 cores, 15 GB RAM, Linux; clean worktree of main at e8e0992, bun 1.4.5, node 26.14.0.

## Ranked by impact versus effort

| Rank | Prompt | Baseline | Target | Likely real gain | Effort | Risk | Plan |
| ---- | ------ | -------- | ------ | ---------------- | ------ | ---- | ---- |
| 1 | make this 100x faster | tests 277.1 s | 2.8 s | **measured: about 13x on tests (22.0 s)**; build unchanged | S | low | [01](01-make-it-100x-faster.md) |
| 2 | be empirical | 0 automatic checks; lint and clean typecheck red | every claim gated | **4 gates and a coverage floor, each shown to fail** | S to M | low | [05](05-be-empirical.md) |
| 3 | find every hidden rule | 6 checked: 1 unguarded, 1 open, 1 unknown | all proven | 25 to 35 rules stated, most proven | M to L | low | [07](07-find-every-hidden-rule.md) |
| 4 | a different model reviews | 0 of 25 pull requests reviewed | all code | the five riskiest areas | M | low; code leaves the house | [03](03-different-model-reviews.md) |
| 5 | every bug becomes a test | 5 of 6 known bugs caught | all | 10 to 15 bugs guarded | S to M | low | [09](09-bugs-into-tests.md) |
| 6 | two models argue | e-invoice format undecided | one right answer | one checked decision | S | low | [08](08-two-models-argue.md) |
| 7 | study the real thing | 0 e-invoices | fully to standard | all invoice kinds pass the validator | L | high: tax | [04](04-study-the-real-thing.md) |
| 8 | find every memory leak | server +4.0 MB over rounds 2 to 8; browser unmeasured | zero | 0 to 2 leaks | M | low | [06](06-find-every-memory-leak.md) |
| 9 | delete half the code | 39,220 lines, 427 dead or repeated | 19,610 lines | about 1%, plus a stale lockfile | S | low | [02](02-delete-half-the-code.md) |
| 10 | lessons become skills | 0 project skills | all lessons | 2 to 3 skills, as a pull request | S | low | [10](10-lessons-into-skills.md) |

None is skipped. Prompts 2, 6 and 9 fit only in part; their plans say why.

## What depends on what

- 03 needs a second model: `codex` logged in, or a model in `opencode` approved. It also reviews every other plan, so set it up first.
- 08 comes before 04. 04 ranks low because of its effort, but it has a date: see its plan.
- 01 before 05, so that checks on pull requests don't wait about 277 s for tests.
- 10 always comes last.
