# 10. turn everything we learned into skills and push it to main

Status: planned
Fit: good, but last: it needs the lessons of the other plans.

## Measured baseline

- Project skills written from this project's own lessons: **0**. Those in `.agents/skills` cover tools (Resend, Better Auth, Elysia and others)
- Lessons exist as rules in `AGENTS.md`, mostly without the failure behind them
- Lessons from this scan: 5 (one dropped table failed 26 later tests; a clean checkout fails the typecheck; the missing `async` goes unnoticed; a single connection can't show deadlocks; the stale second lockfile)
- Machine and input: Intel Core Ultra 5 325, 4 cores, 15 GB RAM, Linux; clean worktree of main at e8e0992, bun 1.4.5, node 26.14.0
- Date measured: 2026-12-16

## Delusional target

The prompt taken literally: everything learned, as skills, on `main`.

Where the target is real, and where it is not: Real for lessons with a failure behind them. The push isn't: this project never commits to `main` directly, so it becomes a pull request.

## Likely real gain

Estimate: 2 to 3 short skills, for example testing, database and locking, and billing.

## Steps

1. Collect findings and surprises from the finished plans.
2. Keep only rules with a failure behind them, and link the test or commit.
3. Write `.agents/skills/<name>/SKILL.md`, linked from `.claude/skills` like the others. Don't repeat `AGENTS.md`; move detail out of it where that makes it shorter.
4. Check by script: frontmatter, links, no secrets, private paths or personal data. The repository is public.
5. Open a pull request and stop.

## Risks and guardrails

- Risk: skills that contradict `AGENTS.md`, or private details in a public repository.
- Guardrail (from the reference file): every rule has its failure; every link resolves; no secrets; push to `main` only if asked.
- Rollback: revert the pull request.

## Effort

S.

## Proof to show when done

- Before: 0 project skills
- After: number of skills, rules and checked links
- Test that fails on the old code: the link and frontmatter check, shown failing on a broken link.
- Reviewer (different model) and findings: pending; must be a different model (see plan 03)

## Result (fill in after the run)

- After value:
- Real gain vs target:
- Why the gap:
- Review findings closed:
- Follow-ups:
