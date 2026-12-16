<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Git branches (project convention)

Always create a new git branch before starting any work — every feature, chore, or hotfix gets its own branch. Never commit directly to `main`.

- Branch naming: `feature/<slug>`, `chore/<slug>`, `hotfix/<slug>` (e.g. `feature/user-auth`).
- Branch off the latest `main`.

# Feature folder structure (project convention)

When implementing a new feature, always use feature folders: create a subfolder named after the feature (under `features/<feature-name>/`), and organize its code into subfolders by kind:

```
features/<feature-name>/
  components/   # UI components for the feature
  hooks/        # feature-specific hooks
  api/          # Elysia plugin for the feature's routes
  lib/          # helpers/utils for the feature (optional)
  types/        # feature types (optional)
```

Do not mix one feature's code into generic `components/`, `hooks/`, or `lib/` folders — those are reserved for truly shared, cross-feature code.

do the same for chore and hotfix.

# API routes: Elysia (project convention)

All API routes use [Elysia](https://elysiajs.com). Never create per-endpoint Next.js `route.ts` files.

- Each feature exports an Elysia plugin from `features/<feature-name>/api/index.ts`.
- Plugins are mounted on the central instance in `lib/server.ts` (prefix `/api`) with `.use()`.
- The only Next.js API file is the catch-all mount `app/api/[[...slugs]]/route.ts`, which delegates to the Elysia app (`app.fetch`).
- Give every route a `response` schema and `detail: { summary, tags }`; they feed the OpenAPI reference at `/api/openapi` (`lib/openapi.ts`, off in production).
- Mark every handler that returns a promise as `async`. Bundled by Next, Elysia otherwise validates the pending promise and answers 422; `bun test` does not show this.
- Errors thrown in plugins: match them with `instanceof` in `onError`, since Elysia takes an error's own `code` property over its registered name.
- `lib/api.ts` turns off Eden's date parsing: send points in time as milliseconds and days as `YYYY-MM-DD`.
- Keep `export type App = typeof app` so the frontend can use an Eden treaty client (`import type { App }`).

# Data fetching: TanStack Query + Eden (project convention)

All API interactions from the frontend use **TanStack Query** combined with the **Eden Treaty client**.

- Queries use `useQuery`/`useInfiniteQuery`; mutations use `useMutation` — never raw `fetch`, axios, or `useEffect` fetching.
- Calls go through the shared typed client `api` from `lib/api.ts` (Eden `treaty<App>` with a type-only import of `App`).
- Feature-specific hooks live in `features/<feature-name>/hooks/` and wrap `useQuery`/`useMutation` around `api` calls.
- After a successful mutation, invalidate related queries (`queryClient.invalidateQueries`) instead of manually patching caches.
- The `QueryClientProvider` lives in `app/providers.tsx`.

# Testing (project convention)

Always add unit and integration tests for everything you build, plus Playwright E2E coverage for user-facing flows.

- **Unit/integration:** `bun test` + Testing Library (`@testing-library/react`, jest-dom matchers, user-event).
- **Colocation:** tests live next to the code they test — `foo.tsx` → `foo.test.tsx` in the same folder (including inside `features/<feature>/components|hooks|api/`).
- **E2E:** Playwright (`npm run test:e2e`), colocated with the page/route it exercises as `page.e2e.ts`. Playwright is configured to match `*.e2e.ts` only, so `bun test` never picks these up.
- **DOM test boilerplate:** every test file that renders components must start with `import "@/tests/setup"` (registers happy-dom + jest-dom matchers) **before** importing `@testing-library/*`.
- **No `screen`:** bun evaluates test-file imports before the DOM is registered, so `screen`'s module-level binding is broken. Use the queries returned by `render()` (`const { getByRole } = render(...)`) or `within(document.body)`.
- **Explicit cleanup:** RTL auto-cleanup only registers in the first test file under bun. Every DOM test file adds `afterEach(cleanup)` (importing `afterEach` from `bun:test` and `cleanup` from `@testing-library/react`).
- **No leftovers:** test files share one process. Whatever a test changes globally (spies, `process.env`, the address of the page) it restores in `afterEach`, not at its end, where a failure would skip it.
- Scripts: `npm run test` (bun test, files in parallel), `npm run test:watch` (bun test --watch), `npm run test:e2e` (Playwright, auto-starts `next dev`), `npm run typecheck`. Pull requests run them on GitHub (`.github/workflows/checks.yml`), where nothing may need a secret.

# Auth and database: Better Auth + Drizzle (project convention)

- Server: `getAuth()` from `features/auth/lib/auth.ts`, sessions in server components via `getSession()` from `features/auth/lib/session.ts`. Every protected page and API route checks the session itself and that the user belongs to the organization it reads.
- Browser: `authClient`, only through the `useMutation` hooks in `features/auth/hooks/`. This is the one exception to Eden, because Better Auth brings its own typed client.
- A Kanzlei is an organization. Roles: `owner`, `admin`, `member`. A user belongs to one Kanzlei only.
- `user.isAdmin` and the `admin` role always change together, through `features/team`. Check access with `canManageTeam()`, never with `isAdmin` alone: it isn't tied to a Kanzlei.
- Better Auth's `/api/auth/organization/*` routes are closed to browsers, except accepting an invitation. Use `/api/team`.
- `member.position` (`lawyer`, `employee`, `trainee`) is the job in the Kanzlei and grants no rights.
- Database: `getDb()` from `lib/db`. Tables live in `features/<feature-name>/lib/<name>-schema.ts` and are exported from `lib/db/schema.ts`. Change the schema only through generated migrations (`bun run db:generate`, `bun run db:migrate`), never `drizzle-kit push`.
- `features/auth/lib/auth-schema.ts` is generated by `bun run auth:generate`; don't edit it.
- Database tests use `createTestDb()` from `@/tests/db` (in-memory Postgres with all migrations, shared and emptied on every call). Tests that change the schema use `createSeparateTestDb()`.
- Forms use TanStack Form with zod schemas: `useAppForm` from `hooks/use-app-form.ts` with the fields in `components/form/`.

# Clients and portal (project convention)

- Staff routes (`features/clients`) resolve a `Staff` with `findStaff()`; services load clients through `lockClient()` or filter by `organizationId`, never by id alone.
- Portal routes (`features/portal`) resolve a `PortalUser`. Portal users belong to no Kanzlei and reach clients only through `client_portal_access`. Return only what was released: entries and cases with `visibleToClient`, documents with a `sharedVersion`, invoices whose PDF is shared. Never return whole rows.
- Every change to a client calls `logAction()`. The log outlives the client, so it never holds client names or contents.
- New tables with client data reference `client` with `onDelete: "cascade"` and appear in `exportClient()`.
- Emails never contain anything confidential, only a link to the portal or the client. Send them with `notifyPortalUsers()` or `notifyStaff()` from `features/portal/lib/portal-notices.ts`; their wording is in `notice-texts.ts`.
- What clients write goes through the same services as the Kanzlei's own changes, with the portal user as `Staff` without rights (`asActor()`), so that logs and versions name them.
- The intake (`features/intake`) changes a client only when the Kanzlei accepts it. Never create deadlines from it automatically.
- Anything a client sends must show up in `listPortalNews()` until someone in the Kanzlei has seen it.

# Cases (project convention)

- Change cases only through `features/cases/lib/case-service.ts`. Every change calls `logCase()` for the case's history and `logAction()` for the client's log.
- The history may hold names and titles, because it is deleted with the client. The client's log never may.
- Always lock the client before its case, otherwise requests can block each other.
- A `caseId` on another table must be a case of the same client: check it with `lockCase()`, and add nothing new to closed cases where it could get lost (deadlines, tasks).
- Parties with the role `opponent` or `co-party` count in the conflict check. Parties never appear in `exportClient()`.
- File numbers come from `case_counter` and are never reused.

# Deadlines and tasks (project convention)

- Deadlines, follow-ups, tasks and appointments are one table, `task`, told apart by `kind`. Change them only through `features/tasks/lib/task-service.ts`: it keeps the four-eyes rule and writes the log.
- Every change calls `logTask()`. Never delete items or log entries; cancel items instead.
- Days are `YYYY-MM-DD` text; calculate with `lib/day.ts` and get today from `getToday()` (Europe/Berlin), never from `new Date()`.
- A list or number about deadlines must show when loading failed or the list is cut off, never an all-clear.
- `sendReminders()` must stay safe to run repeatedly: claim a `task_notice` row before sending, release it on failure.

# Documents (project convention)

- Change documents only through `features/documents/lib/document-service.ts`. It checks the Kanzlei, writes the client's log and keeps files and rows in step.
- Files go through `getStorage()` from `lib/storage`, never to the browser by a storage URL. Store with `withStoredFile()`, delete with `discardFiles()` in the transaction and `emptyTrash()` after it.
- Upload files with `useUploader()` and `<FileUploader>` (Uppy). This is an exception to Eden, because `fetch` reports no upload progress. Keep automatic retries off: a lost answer would save the file twice.
- Versions are never changed or deleted one by one; add a new one instead.
- Clients see only `sharedVersion`, never the current version by default.
- Document contents stay in house: text recognition and preview run in the browser with the files in `public/vendor`. The only exception is the AI in `features/ai`, once the Kanzlei has switched it on. Never send them to another service without asking.
- A search result must say when documents are not searchable yet (`unread`) or the list is cut off.
- Storage tests use `storedFiles` from `@/tests/storage`; E2E tests remove their files with `deleteFiles()` before `deleteAccount()`.

# AI and workflows (project convention)

- Ask AI only through `features/ai/lib/ai-service.ts`: it checks that the Kanzlei has switched AI on, the daily limit and the Kanzlei of the document. The provider is Mistral, only through the EU endpoint and with a pinned model (`assistant.ts`).
- Every answer is a suggestion someone has to accept. AI never enters or calculates deadlines: periods come from `deadlinePresets`, the calculation from `calculateDeadline()`.
- Validate answers with zod, treat them and the documents as untrusted, and check quotes against the text. Finding nothing is never shown as an all-clear.
- Names and addresses of clients go into drafts as placeholders and are filled in by us.
- Tests never ask the real service: use `createFakeAssistant()` from `@/tests/assistant`. `bun run ai:check` does, with an invented letter only.
- Workflows start with `runWorkflows()` in the transaction of the change that sets them off. They create tasks and follow-ups, never deadlines, and run once per subject (`workflow_run`).

# Time tracking and billing (project convention)

- Change times only through `features/billing/lib/time-service.ts`, invoices and payments only through `invoice-service.ts`. Every change locks with `openCase()` and calls `logBilling()`.
- A time belongs to a case or, until it is assigned to one, to a client (`time_entry.client_id`), never to both. Reading times through `legal_case` alone misses the latter; join the client with `coalesce`. Only times with a case can be billed.
- Money is whole cents (`lib/money.ts`), rates are hundredths (130 is 1,3), durations are minutes (`lib/format-duration.ts`).
- Hourly rates come from `findRate()` in `rate-service.ts` (case, then client by position, then Kanzlei) and are copied to the time entry. Never take them from the terms directly.
- All sums come from `calculateInvoice()`, used by the server and the preview. Issuing takes the total the user has seen and fails if it has changed.
- Issued invoices, their snapshot and their PDF never change; cancel them instead. Payments are reversed, never deleted.
- Invoice numbers come from `invoice_counter`, in the same transaction that saves the invoice, so there are no gaps.
- Change `fee-schedule.ts` only from the text of the law, together with the official table in `calculate.test.ts`.
- In subqueries, name columns with their table (`qualified()`): without a join, Drizzle leaves it out.
- PDF footers with page numbers are placed with `top`; with `bottom` they vanish. Check PDFs with `readPdf()` from `@/tests/pdf`.

# Controlling (project convention)

- `features/controlling` only reads what billing, cases and tasks have recorded. Its one table, `staff_capacity`, holds weekly hours and internal cost per person.
- Every route is for owners and admins only (`staff.canManage`); never show these figures, the hours or the cost anywhere else.
- Take revenue from `selectFees()`: interim and final invoices, less their cancellations. Adding advances would count them twice.
- A missing cost or working time is `null` and shown as a dash, also in sums. Never treat it as zero.
- Calculations for page, CSV and PDF are in `lib/figures.ts`, periods in `lib/period.ts`.
- Save tables with `downloadCsv()` from `lib/csv.ts`; it keeps names from running as formulas.

# Versions (project convention)

- Every change to a client, case, document or task saves a version in the same transaction: `takeSnapshot()` after locking the record, `saveVersion()` at the end, with `null` for a new one. Don't write to `record_version` directly.
- A new column or list on these records also goes into `features/versions/lib/snapshot.ts` and `versionFieldLabels`, otherwise its changes are lost.
- Values are readable German text as it was at the time. Name clients only by number, because a record may outlive them.
- Versions are never changed, and deleted only with their client. Fields with other people's data are left out of `exportClient()` (`thirdPartyFields`).

# Email: Resend (project convention)

All email goes through [Resend](https://resend.com). Never add another provider or SMTP, and never call the Resend SDK directly.

- Send only with `sendEmail()` from `lib/email/send-email.ts`, server-side only. It throws when Resend rejects the email.
- Always pass an `idempotencyKey` (`<event-type>/<entity-id>`, e.g. `welcome/user-123`) and a `category`.
- Templates are React Email components (import from `react-email`, not the deprecated `@react-email/components`), default-exported from `features/<feature-name>/emails/` and wrapped in `EmailLayout` from `lib/email/components/email-layout.tsx`. Email text is German.
- Configuration: `RESEND_API_KEY` and `EMAIL_FROM`, validated with zod in `lib/email/env.ts`.
- **Tests never send real email.** `tests/setup.ts` removes the credentials and captures emails; assert on `sentEmails` from `@/tests/email`. E2E users must use `@advoc8.test` addresses, which are never sent.
