# 02. delete half the codebase without breaking anything

Status: planned
Fit: partial. There is very little dead code.

## Measured baseline

- Hand-written code without tests and the generated auth schema: **39,220 lines**. All `.ts`/`.tsx` in git, tests included: 51,281 lines
- Files no app entry reaches: 2 (`components/ui/avatar.tsx`, `components/ui/card.tsx`), **216 lines**
- Exports nobody references: 4, all types (`ResetPasswordValues`, `InvoiceStatus`, `CaseLogEntry`, `Opponent`)
- Repeated code (windows of 60 equal tokens): **211 lines**, most of it in forms and API plugins
- `package-lock.json`: 13,895 lines, last changed in b925a61, while `bun.lock` has been updated since
- Packages without an import: `@ui-sdk/core` (`@ui-sdk/react` already depends on it) and `@react-email/ui` (`react-email` refers to it: keep unless `bun run email:dev` works without)
- Tool: a script on the project's own TypeScript compiler (import graph, find-references, token windows). knip and jscpd were not run
- Machine and input: Intel Core Ultra 5 325, 4 cores, 15 GB RAM, Linux; clean worktree of main at e8e0992, bun 1.4.5, node 26.14.0
- Date measured: 2026-12-16

## Delusional target

The prompt taken literally: 19,610 lines gone.

Where the target is real, and where it is not: Not real. Dead and repeated code together are 427 lines, about 1%. Reaching half would mean deleting features.

## Likely real gain

Estimate: 300 to 450 hand-written lines, one package, and the 13,895-line stale lockfile (reported separately, it isn't code).

## Steps

1. Save the behaviour to keep: test output, the route list from the build and the OpenAPI JSON from `lib/openapi.ts`.
2. Delete the two unused components and four unused types. Check: typecheck, tests, build.
3. Ask whether anyone installs with npm. If not, delete `package-lock.json`; `playwright.config.ts` calls `npm run dev`, which doesn't need it.
4. Remove `@ui-sdk/core` from `package.json`. Check: clean install and build.
5. Merge the repeated join forms (`team`, `portal`) and the repeated API error handling, only where the result is shorter and clearer.
6. Compare the saved output after every batch.

## Risks and guardrails

- Risk: shared code can tie features together that should change separately, and the project wants feature folders.
- Guardrail (from the reference file): output stays byte for byte identical (OpenAPI JSON, route list); one commit per batch; never delete something only because it is untested; ask before removing migrations or public API.
- Rollback: revert the single batch.

## Effort

S. Most of the time goes into checking.

## Proof to show when done

- Before: 39,220 lines, 216 unreachable, 211 repeated
- After: the same script on the new commit, and a `diff` of the saved output
- Test that fails on the old code: not applicable to deletions; the identical output is the proof.
- Reviewer (different model) and findings: pending; must be a different model (see plan 03)

## Result (fill in after the run)

- After value:
- Real gain vs target:
- Why the gap:
- Review findings closed:
- Follow-ups:
