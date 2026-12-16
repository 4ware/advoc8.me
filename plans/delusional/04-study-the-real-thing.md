# 04. go study how the real thing works

Status: planned
Fit: good. The real thing is the e-invoice (EN 16931: XRechnung, ZUGFeRD).

## Measured baseline

- Invoices with structured data: **0**. `README.md` says invoices are plain PDFs, "not e-invoices (XRechnung, ZUGFeRD)"; `features/billing/lib/render-invoice.tsx` (237 lines) only makes a PDF
- EN 16931 rules an issued invoice passes: not measurable until there is XML and an official validator to run it through
- Deadline, from secondary sources: from 1 January 2027 for domestic B2B invoices of businesses with more than 800,000 euros turnover in 2026, from 1 January 2028 for all others ([DIHK](https://www.dihk.de/de/serviceportal/fuer-gewerbetreibende-unternehmer/recht-regeln-und-sicherheit/e-rechnung-2027-endet-fuer-groessere-betriebe-die-allgemeine-uebergangsfrist--194590), [ETL](https://www.etl.de/zeitplan)). The law (§ 27 Abs. 38 UStG) and the ministry's FAQ were not read yet, and a postponement has been proposed
- Machine and input: Intel Core Ultra 5 325, 4 cores, 15 GB RAM, Linux; clean worktree of main at e8e0992, bun 1.4.5, node 26.14.0
- Date measured: 2026-12-16

## Delusional target

The prompt taken literally: every invoice exactly as the standard demands.

Where the target is real, and where it is not: Real: official validators answer pass or fail. Not real for every special case at once; start with what the app issues today.

## Likely real gain

Estimate: all invoice kinds the app issues (advance, interim, final, cancellation) pass the validator with 0 errors.

## Steps

1. Read and link the law, the ministry's FAQ, the XRechnung specification and the ZUGFeRD documentation. If the dates above are wrong, stop and tell you.
2. Choose the format with plan 08 first.
3. Map the invoice snapshot to EN 16931 fields and list what is missing, such as the buyer's VAT ID or an electronic address. Missing fields need a migration and a form.
4. Write down the hard cases and ask a tax adviser: court fees passed on, advances with VAT deducted (§ 14 Abs. 5 UStG), small businesses (`vatMode`).
5. Build it in `features/billing/lib/` from the same `calculateInvoice()` result, saved with the PDF when issuing.
6. Validate one invoice of each kind and VAT mode with the official validator, outside production.
7. Update `README.md` and add a test per rule, with its source in a comment.

## Risks and guardrails

- Risk: wrong invoices are a tax problem for the Kanzlei, and issued ones can never be changed.
- Guardrail (from the reference file): cite sources in plan and code; turn them into checks; show disagreements instead of choosing quietly; respect licences; guard each rule with a test.
- Rollback: a setting per Kanzlei, off at first. Invoices already issued stay untouched.

## Effort

L. New data, a migration and legal questions.

## Proof to show when done

- Before: 0 e-invoices
- After: validator reports for every kind of invoice, 0 errors
- Test that fails on the old code: a test that issues an invoice and expects valid XML; today there is none.
- Reviewer (different model) and findings: pending; must be a different model (see plan 03)

## Result (fill in after the run)

- After value:
- Real gain vs target:
- Why the gap:
- Review findings closed:
- Follow-ups:
