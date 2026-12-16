# 06. find every memory leak

Status: planned
Fit: partial. The server looks healthy on public pages; the browser is unmeasured.

## Measured baseline

- Server memory (`next start`, 2,100 requests a round to `/`, `/login` and `/api/health`): start 277.0 MB, then 564.6, 585.2, 591.1, 604.4, 607.9, 595.9, 600.1, **589.2 MB**. Growth from round 2 to 8: **+4.0 MB**, flat after round 4
- Not measured: logged-in pages, PDF creation, uploads and everything in the browser. They need a login and a database
- Code that holds resources (search over the source): 1 interval, 1 global listener, 2 object URLs, PDF tasks and OCR workers. All have a cleanup in the code; that is reading, not proof
- Machine and input: Intel Core Ultra 5 325, 4 cores, 15 GB RAM, Linux; clean worktree of main at e8e0992, bun 1.4.5, node 26.14.0
- Date measured: 2026-12-16

## Delusional target

The prompt taken literally: zero leaks anywhere.

Where the target is real, and where it is not: Real for each path a soak covers. Code it never reaches stays unknown.

## Likely real gain

Estimate: 0 to 2 leaks. The likeliest places are the PDF preview and the text recognition, with line coverage of 5.56% and 30.12%.

## Steps

1. Server, logged in: soak the Elysia app on the test database in rounds of equal requests (lists, invoice PDF, document upload and download). Record heap after a forced collection.
2. Browser: on a Neon feature branch, open and close a PDF document 50 times with Playwright; record heap, canvases and workers after each 10.
3. Repeat with images, text recognition of a scan, timers on `/times`, and switching between pages.
4. Leave a page with a timer open for an hour and compare.
5. Fix what climbs, one branch per leak, and repeat the same soak.

## Risks and guardrails

- Risk: warm-up taken for a leak, or a soak filling the wrong database.
- Guardrail (from the reference file): compare from round 2 on; same input and rounds; no bigger limits or restarts as a fix; say what was not covered.
- Rollback: revert the single fix; delete the Neon branch.

## Effort

M. Building the soak is the work.

## Proof to show when done

- Before: server +4.0 MB from round 2 to 8 on public pages
- After: the same table for every path
- Test that fails on the old code: a soak check per leak found.
- Reviewer (different model) and findings: pending; must be a different model (see plan 03)

## Result (fill in after the run)

- After value:
- Real gain vs target:
- Why the gap:
- Review findings closed:
- Follow-ups:
