# 08. let two different models decide on their own. then make them argue

Status: planned
Fit: good. One decision is open and hard to reverse.

## Measured baseline

- Open decision: which e-invoice format to issue, and whether to write the XML ourselves or use a library (plan 04)
- Decision records in the repository: **0**
- Second model: `codex` not logged in, `opencode` available but not called (plan 03)
- Machine and input: Intel Core Ultra 5 325, 4 cores, 15 GB RAM, Linux; clean worktree of main at e8e0992, bun 1.4.5, node 26.14.0
- Date measured: 2026-12-16

## Delusional target

The prompt taken literally: two models agree on the one right answer.

Where the target is real, and where it is not: Real as a way to bring facts to light. Agreement isn't proof, and you decide.

## Likely real gain

One written decision with its claims checked. A percentage makes no sense here.

## Steps

1. Write the question with its facts: issued invoices never change, the PDF stays in the case, consumers and businesses are both billed, the hosting limits, the AGPL licence.
2. Ask Claude and a second model family in fresh sessions, without showing either the other's answer.
3. Give each the other's answer and ask for its strongest objection.
4. Check every claim the choice depends on: try the library with one invoice, run the validator, read the licence and the source.
5. You choose. Record what, why and what was rejected in `docs/decisions/`.

## Risks and guardrails

- Risk: two confident models can share the same mistake.
- Guardrail (from the reference file): fresh sessions, different families; claims tested; the user makes the final call; only for decisions that are expensive to reverse.
- Rollback: nothing to undo, it is a document.

## Effort

S. Needs the second model from plan 03.

## Proof to show when done

- Before: no recorded decision
- After: both answers, the objections, the checked claims and your choice
- Test that fails on the old code: not applicable, no code changes.
- Reviewer (different model) and findings: pending; must be a different model (see plan 03)

## Result (fill in after the run)

- After value:
- Real gain vs target:
- Why the gap:
- Review findings closed:
- Follow-ups:
