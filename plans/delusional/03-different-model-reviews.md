# 03. never let the model that wrote the code review it. use a different model

Status: planned
Fit: good, once a second model is set up.

## Measured baseline

- Merged pull requests with a review on GitHub: **0 of 25**, with 126,619 added lines (`gh pr list --state merged --json reviews,additions`)
- Findings per review: not measurable, there are no reviews to count
- Second models here: `codex` is installed but not logged in. `opencode` lists GLM 5.3 (Hetzner) and several free models; none was called
- Machine and input: Intel Core Ultra 5 325, 4 cores, 15 GB RAM, Linux; clean worktree of main at e8e0992, bun 1.4.5, node 26.14.0
- Date measured: 2026-12-16

## Delusional target

The prompt taken literally: every line reviewed by a model that didn't write it.

Where the target is real, and where it is not: Real for every change from now on, and for the riskiest existing code. Not useful for all 126,619 past lines, which include lockfiles and generated files.

## Likely real gain

Estimate: five risk areas reviewed. The number of real findings can't be known beforehand.

## Steps

1. You choose the reviewer: log in to `codex`, or approve a model in `opencode`. Agree which files it may see; `.env` never.
2. Review by risk, one area per session: access between Kanzleien and the portal (`features/portal`, `features/clients/lib`); money (`features/billing/lib`); deadlines (`features/tasks/lib`); files (`features/documents/lib`, `lib/storage`); sessions and invitations (`features/auth`, `features/team`).
3. Give the reviewer the code, the rules in `AGENTS.md` and the test commands, not a summary. It runs the checks itself.
4. Number the findings with severity and PASS or NOT PASS. Reproduce each one with a failing test before fixing it.
5. Fix on `hotfix/<slug>` branches. Close a finding only on a new run.
6. Use the same reviewer for every other plan here.

## Risks and guardrails

- Risk: false findings cost time, and code goes to another company.
- Guardrail (from the reference file): different model family, fresh session; no author's summary; the reviewer re-measures; without a second model the work is marked unreviewed.
- Rollback: reviews change nothing; each fix is its own branch.

## Effort

M. Needs your login or approval first.

## Proof to show when done

- Before: 0 of 25 reviewed
- After: findings per area: reported, real, fixed
- Test that fails on the old code: one per confirmed finding.
- Reviewer (different model) and findings: this plan sets up the reviewer

## Result (fill in after the run)

- After value:
- Real gain vs target:
- Why the gap:
- Review findings closed:
- Follow-ups:
