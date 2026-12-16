# advoc8.me

Practice management for German law firms (Kanzleien): clients, cases, deadlines, documents,
time tracking and billing in one web app, with a portal for the clients. The interface is
in German; code and documentation are in English.

## Contents

- [What it does](#what-it-does)
- [Getting started](#getting-started)
- [Scripts](#scripts)
- [Project structure](#project-structure)
- [Contributing](#contributing)
- [Production](#production)
- [License](#license)
- Technical guides: [Database](#database) · [API](#api) · [Email](#email) · [Tests](#tests) · [Landing page](#landing-page)
- Features: [Login and Kanzleien](#login-and-kanzleien) · [Clients and client portal](#clients-and-client-portal) · [Cases](#cases) · [Deadlines, tasks and calendar](#deadlines-tasks-and-calendar) · [Documents](#documents) · [Time tracking and billing](#time-tracking-and-billing) · [Controlling](#controlling) · [AI and workflows](#ai-and-workflows) · [Versions](#versions)

## What it does

| Area | In short |
| ---- | -------- |
| [Clients](#clients-and-client-portal) | Master data, contacts, communication and a conflict check for every new name |
| [Client portal](#clients-and-client-portal) | Digital intake, messages, documents, invoices and case status, as far as the Kanzlei releases them |
| [Cases](#cases) | File numbers, parties, notes and history |
| [Deadlines](#deadlines-tasks-and-calendar) | Deadline calculator, early warnings, a second person's check, calendar and reminders by email |
| [Documents](#documents) | Versions, templates, and full-text search that includes scans |
| [Billing](#time-tracking-and-billing) | Timers, hourly rates, RVG fees, flat fees, invoices as PDF and payments |
| [Controlling](#controlling) | Revenue, utilization, open invoices and profitability for owners and admins |
| [AI and workflows](#ai-and-workflows) | Optional summaries, deadline suggestions and drafts; tasks created automatically |
| [Versions](#versions) | Who changed what and when, with the values before and after |

Built with [Next.js](https://nextjs.org) 16 and React 19, [Tailwind CSS](https://tailwindcss.com)
and [shadcn/ui](https://ui.shadcn.com), [Elysia](https://elysiajs.com) with Eden and
[TanStack Query](https://tanstack.com/query), [Drizzle](https://orm.drizzle.team) on
Postgres, [Better Auth](https://better-auth.com), [Zod](https://zod.dev) and
[Resend](https://resend.com).

## Getting started

You need [Bun](https://bun.sh), Node.js 20.9 or newer, a [Neon](https://neon.com) project
and a [Resend](https://resend.com) account.

1. Get the code and install the packages:

   ```bash
   git clone https://github.com/4ware/advoc8.me.git
   cd advoc8.me
   bun install
   cp .env.example .env
   ```

2. Fill in `.env`. The comments in [`.env.example`](.env.example) say where each value
   comes from.

   | Variable | Needed for |
   | -------- | ---------- |
   | `DATABASE_URL` | Everything behind the login. Use a development branch, never production |
   | `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL` | Accounts and sessions |
   | `RESEND_API_KEY`, `EMAIL_FROM` | Emails. Signing up needs them, because the address has to be verified |
   | `AWS_ENDPOINT_URL_S3`, `AWS_REGION`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY` | Documents and invoice PDFs, in the private bucket `documents` of the same Neon branch |
   | `CRON_SECRET` | Optional: starting [reminders](#reminders) through the API |
   | `MISTRAL_API_KEY` | Optional: the [AI features](#ai-and-workflows) |

3. Create the tables and start the app:

   ```bash
   bun run db:migrate
   bun run dev
   ```

4. Open http://localhost:3000/signup, register a Kanzlei and follow the link in the email.

Before the first invoice, enter the invoice details and the usual hourly rates at
`/organization`.

## Scripts

Run them with `bun run <name>`.

| Script | Purpose |
| ------ | ------- |
| `dev` | Development server on port 3000 |
| `build`, `start` | Production build, and the server for it |
| `typecheck`, `lint`, `format` | TypeScript, ESLint and Prettier |
| `test`, `test:watch`, `test:coverage` | Unit and integration tests, the last with a minimum coverage |
| `test:e2e` | Browser tests with Playwright |
| `db:generate`, `db:migrate` | Write a migration after a schema change, and run open migrations |
| `db:studio` | Browse and edit the database from `.env` |
| `auth:generate` | Write the auth tables again after a change to the Better Auth plugins |
| `email:dev`, `email:test` | Preview the email templates, and send a test email |
| `tasks:remind` | Send the due [reminders](#reminders) |
| `ai:check` | Check the Mistral key with an invented letter |

## Project structure

```
app/          Pages, and the one API route that hands over to Elysia
features/     One folder per feature: components/, hooks/, api/, lib/, types/, emails/
components/   Shared components; ui/ holds those from shadcn/ui
hooks/        Shared hooks
lib/          Shared code: API server and client, database, email, storage, money, days
drizzle/      Generated migrations
tests/        Helpers for tests; the tests themselves are next to the code
scripts/      Copies the PDF and text recognition files on install
```

Add a shadcn/ui component with `bunx shadcn@latest add <name>`.

## Contributing

- Create a branch from the latest `main`: `feature/<slug>`, `chore/<slug>` or
  `hotfix/<slug>`. Changes reach `main` through a pull request only.
- GitHub runs lint, typecheck, tests with coverage and the build on every pull request
  (`.github/workflows/checks.yml`), without any secrets.
- Before opening one, run `bun run typecheck`, `bun run lint` and `bun run test`, and
  `bun run test:e2e` for changes users can see.
- Add tests for what you build, and update this README when setup, scripts or behavior
  change.
- [`AGENTS.md`](AGENTS.md) has the conventions for each area, for people and coding agents
  alike. Read the part about the area you change: it covers rules such as who may see what
  and which service writes the logs.

## Production

- Set the same variables as in `.env`, with the production database and storage, and the
  public address as `BETTER_AUTH_URL`.
- Run the migrations on the production database with every release. The previous version
  may still be running then, so only add to the schema and remove old parts later.
- Start the [reminders](#reminders) every morning. Without that, nobody is reminded of a
  deadline by email.
- `GET /api/health` answers `{ "status": "ok" }` with the uptime while the app runs.

## Database

Postgres on [Neon](https://neon.com), accessed with
[Drizzle](https://orm.drizzle.team) through `getDb()` from `lib/db`.

1. Set `DATABASE_URL` in `.env`.
2. Run `bun run db:migrate`. A running dev server picks up a changed `DATABASE_URL`
   without a restart.
3. Optional: browse and edit the data with `bun run db:studio`, then open
   https://local.drizzle.studio. It changes the database from `.env` directly.

Tables are defined in `features/<feature-name>/lib/<name>-schema.ts` and exported
from `lib/db/schema.ts`. After changing one, run `bun run db:generate --name <change>`
and commit the new file in `drizzle/`.

## API

API routes are [Elysia](https://elysiajs.com) plugins, mounted in `lib/server.ts`.
While developing, the API reference is at http://localhost:3000/api/openapi and the
OpenAPI document at `/api/openapi/json`. Both are off in production. The Better Auth
endpoints under `/api/auth` are not listed.

## Email

Email is sent through [Resend](https://resend.com) from the verified domain
`advoc8.me`, with [React Email](https://react.email) templates.

1. Create a key with "Sending access" for `advoc8.me` at
   [resend.com/api-keys](https://resend.com/api-keys) and set `RESEND_API_KEY`.
2. Run `bun run email:test`. It sends one email to Resend's test inbox; pass an
   address to send it to yourself: `bun run email:test you@your-domain.com`.

```tsx
import { sendEmail } from "@/lib/email/send-email"

await sendEmail({
  to: user.email,
  subject: "Willkommen bei advoc8.me",
  template: <WelcomeEmail name={user.name} />,
  idempotencyKey: `welcome/${user.id}`,
  category: "welcome",
})
```

- Templates live in `features/<feature-name>/emails/` and use `EmailLayout` from
  `lib/email/components/`. Preview them with `bun run email:dev`
  (http://localhost:3001).
- Tests never send email. They capture it in `sentEmails` from `@/tests/email`.
  Reserved domains such as `@advoc8.test` are never sent to.

## Tests

- `bun run test`: unit and integration tests. Database tests run the migrations
  on an in-memory Postgres (`createTestDb()` from `@/tests/db`). It is shared and emptied
  for every test; a test that changes the schema uses `createSeparateTestDb()`. `bun run test`
  runs files in parallel, one worker per processor core. A test may take 20 seconds,
  because a computer that is short of memory can stall for several.
- `bun run test:coverage` also fails when the tests cover less of the app than the floors
  in `scripts/check-coverage.ts`.
- `bun run test:e2e`: Playwright. It uses the database from `.env` and deletes the
  `@advoc8.test` users it creates.
- `bun test <path>` runs single files or folders, `bunx playwright test <path>` single
  browser tests. Playwright uses a development server that is already running, or starts
  one. Install its browser once with `bunx playwright install chromium`.
- Tests are next to the code: `foo.test.tsx` for unit and integration tests,
  `page.e2e.ts` for browser tests. They never send real email or ask the real AI.

## Landing page

The landing page lives in `features/landing/` and follows the design of
[advocate-firm-preview.lovable.app](https://advocate-firm-preview.lovable.app/).

- Copy and example data: `features/landing/lib/content.ts`
- Colors: CSS variables in `app/globals.css`. `--navy` stays navy in both color
  schemes, `--heading` switches to near-white in dark mode.
- Fonts: DM Sans for text, Manrope for headings (`app/layout.tsx`)
- Calls to action: `<SignupLink>` leads to `/signup`. The header also links to
  `/login`.
- Dialogs: `LandingDialogProvider` renders the open source dialog. Open it with
  `<DialogButton dialog="source">`.
- Favicon: `app/icon.svg`, with `app/favicon.ico` rendered from it as a fallback

## Login and Kanzleien

[Better Auth](https://better-auth.com) with its organization plugin, in
`features/auth/`. Set `BETTER_AUTH_SECRET` and `BETTER_AUTH_URL` in `.env`.

| Route              | Purpose                                                    |
| ------------------ | ---------------------------------------------------------- |
| `/signup`          | Registers a user and their Kanzlei                         |
| `/verify-email`    | Target of verification links; requests a new link          |
| `/login`           | Logs in; needs a verified email address                    |
| `/forgot-password` | Requests a password reset link                             |
| `/reset-password`  | Target of reset links; sets the new password               |
| `/dashboard`       | Default page when logged in; `/`, `/login`, `/signup` redirect here |
| `/profile`         | Edit name, email address and password; opened from the menu at the top right |
| `/team`            | Members and invitations; for owners and admins only        |
| `/invitation`      | Target of invitation links; creates the account and joins the Kanzlei |

- Signup creates the user, the Kanzlei (organization) and an `owner` membership in
  one transaction: either all of them exist or none.
- Verification and reset links are valid for one hour. A password reset ends all
  sessions of the user.
- Changing the email address takes two links: the first goes to the current address,
  the second to the new one. Changing the password logs out all other devices.
- Signup, password reset and email changes never reveal whether an email address is
  registered.
- Owners and admins invite people by email. Each member is a lawyer, employee or
  trainee (Anwalt, Mitarbeiter, Referendar). Invitations are valid for seven days,
  and everyone belongs to one Kanzlei only.
- Removing someone from the team ends their access at once. Their account remains, so
  they can be invited again.
- In server components, get the session with `getSession()` from
  `features/auth/lib/session.ts` and check it in every protected page.
- After changing plugins in `features/auth/lib/auth.ts`, run
  `bun run auth:generate`, then `bun run db:generate`.

Auth endpoints are limited per IP address in production.

## Clients and client portal

| Route                | Purpose                                                          |
| -------------------- | ---------------------------------------------------------------- |
| `/clients`           | Search and filter clients, quick conflict check                  |
| `/clients/new`       | Add a client; checks for conflicts of interest first             |
| `/clients/[id]`      | One client; `?tab=` is `data`, `contacts`, `history`, `cases`, `tasks`, `times`, `rates`, `documents`, `conflicts`, `portal`, `versions` or `privacy` |
| `/portal`            | What clients see themselves; `?tab=` is `overview`, `intake`, `messages`, `documents`, `invoices` or `data`, `?client=` picks one of several mandates |
| `/portal/invitation` | Target of portal invitations; creates the client's account       |

- All members of a Kanzlei work with all its clients. Only owners and admins export
  data, delete clients and read the access log.
- A client starts as an inquiry (`prospect`). The mandate can only be accepted once the
  conflict check is settled without a conflict.
- The conflict check compares names with all clients, contacts and opponents of the
  Kanzlei, also those in cases, ignoring case, accents, titles, legal forms and single typos. It runs again
  for every new opponent and name. Any hit needs a decision with a reason.
- Clients are invited to the portal by email (valid for 14 days) and log in on
  `/login`. They only see what the Kanzlei has released, never internal notes. Emails say
  that there is something new, never what.
- Case status: a case appears in the portal once it is released on its overview, with file
  number, title, legal area, status and a text written for the client.
- Messages are marked as new until the other side has read them. The Kanzlei answers in the
  client's history and sees there when the client has read an entry.
- Clients upload files for the Kanzlei, if they like to one of their released, running
  cases. The files become normal documents marked "Vom Mandanten"; only the Kanzlei can
  delete them. The responsible person gets at most one email per hour about uploads.
- Invoices appear once their PDF is released, with what is still open. Drafts never do.
- Digital intake (Mandatsaufnahme): requested on the client's tab `portal`, filled in by the
  client in the portal, then checked by the Kanzlei and returned or taken over into master
  data, opponents (with a conflict check) and, if wanted, a new case. Deadlines the client
  names are only quoted: someone has to check and enter them. There is no public form; new
  prospects are added as an inquiry and invited.
- The dashboard lists unread messages, unopened uploads and intakes waiting for a check.
- Ended mandates can be deleted after six years, counted from the end of the year
  (§ 50 BRAO), inquiries at any time. Nothing is deleted automatically; the filter
  "Löschung fällig" lists what is due. The access log keeps the client's number only.

## Cases

| Route         | Purpose                                                                     |
| ------------- | --------------------------------------------------------------------------- |
| `/cases`      | Search by file number, title, client and parties; filter by status, legal area and person |
| `/cases/new`  | Open a case; `?client=` preselects the client                               |
| `/cases/[id]` | One case; `?tab=` is `overview`, `parties`, `tasks`, `documents`, `billing`, `notes`, `history` or `versions` |

- A case belongs to one client for good. File numbers count up per Kanzlei and year
  (`12/26`) and are never used twice, even after a case was deleted with its client.
- Opponents in a case take part in the conflict check; a new one starts it again.
- Deadlines, follow-ups and documents can be put into a case of the same client.
  Documents that exist already are added on the tab "Dokumente"; one without a client
  then belongs to the client of the case.
- A case can only be closed when nothing in it is open, and a mandate only ended when all
  cases are closed. The filter "Ohne Wiedervorlage" lists running cases with nothing
  planned.
- The history names documents, deadlines and parties. It is deleted with the client.
- Clients see a case in the portal only after it was released there (see above).

## Deadlines, tasks and calendar

| Route         | Purpose                                                                  |
| ------------- | ------------------------------------------------------------------------ |
| `/tasks`      | Open items by urgency; `?view=team` shows the load per person, `?view=control` the control of deadlines and their log |
| `/tasks/new`  | Add a deadline, follow-up, task or appointment; `?client=`, `?case=`, `?kind=` and `?date=` preselect |
| `/tasks/[id]` | Verify, complete, change and read the log of one item                    |
| `/calendar`   | Month view of the Kanzlei; `?month=YYYY-MM`                              |

- The calculator (`features/tasks/lib/deadline-calculator.ts`) suggests the end of a
  deadline by §§ 187, 188 and 193 BGB, with the holidays of the chosen state. Holidays
  that apply to parts of a state only are left out, so a deadline rather ends too early
  than too late. It is an aid: every deadline has to be checked by a person.
- Every deadline has a responsible person, an early warning (Vorfrist) and a second
  person who verifies it. Whoever set the date can't verify it, unless they are alone in
  the Kanzlei. A new date needs a reason and a new verification.
- Nothing can be deleted, only completed or cancelled; for deadlines with a note. Clients
  with open deadlines can't be deleted.

### Reminders

Reminders are **only sent when something starts them**. Run one of these every morning:

- `bun run tasks:remind`, with the environment of the app
- `POST /api/reminders` with the header `Authorization: Bearer <CRON_SECRET>`. The
  endpoint is off as long as `CRON_SECRET` is not set.

Each person gets one email with numbers and a link, no details. The responsible person is
reminded on the reminder date, on the due date and once it is overdue. Owners and admins
are included for deadlines due today, for everything overdue and for items nobody is
responsible for. Overdue deadlines are sent again every day. Running it more often sends
nothing twice; failed emails are tried again on the next run.

## Documents

| Page                        | Purpose                                                          |
| --------------------------- | ---------------------------------------------------------------- |
| `/documents`                | All documents; search by title, client and content               |
| `/documents/new`            | Write a document; `?client=`, `?case=` and `?template=` preselect |
| `/documents/[id]`           | Preview, versions, sharing and details of one document           |
| `/documents/templates`      | Templates; `/new` adds one, `/[id]` changes it                   |

- Accepted are PDF, Word (docx), Excel (xlsx), ODT, JPG, PNG and TXT up to 25 MB. The
  server checks the content, not the file name. PDF, images and text have a preview.
- Uploads use [Uppy](https://uppy.io) with a progress bar (`lib/uploader.ts` and
  `components/file-uploader.tsx` in `features/documents`). Files go to our own API.
- Every upload and every edit adds a version. Restoring an old one adds it again on
  top, so nothing is overwritten.
- Templates are text with placeholders such as `{{mandant.name}}`, which are filled
  with the data of the client and the case. The result is saved as Word or PDF.
- Text is read in the user's browser, scans included (Tesseract, German), and can be
  checked and read again on the document's page. It only leaves for another service if
  the Kanzlei has switched on AI (see below). If the window is closed too early, the list says which
  documents can't be searched yet and offers to read them.
- The search covers the current version of each document.
- Sharing shows the client one chosen version in the portal. Newer versions stay
  internal until they are shared too.

Files are in the private bucket `documents` of the Neon branch, so each branch needs the
bucket and its own credential (`AWS_*` in `.env.example`). `scripts/copy-assets.mjs`
copies the PDF and text recognition files to `public/vendor` on install and before a
build; they are not committed.

## Time tracking and billing

| Route               | Purpose                                                                |
| ------------------- | ---------------------------------------------------------------------- |
| `/times`            | The user's timers and all recorded times, by person and state          |
| `/billing`          | Open items with their sums, or all invoices and drafts                 |
| `/organization`     | Name, usual hourly rates and invoice details of the Kanzlei (owners, admins) |
| `/billing/[id]`     | Edit and issue a draft; or an issued invoice with its payments         |

Timer, fee agreement, times and invoices of a case are on its tab `?tab=billing`.

- Time can also be recorded for a client without a case, on the client's tab `?tab=times`.
  It can't be billed until it is assigned to one of the client's cases; "Bearbeiten" does
  that and takes the rate of the case. `/times` has a filter for it, and the case's billing
  tab points it out. Timers always belong to a case.
- Each person has one timer per case, and only one of them runs. The time is kept on the
  server, so it goes on when the page is closed.
- A case is billed by the RVG, by the hour or at a flat fee. The fee agreement is created
  as a Word draft (`features/billing/lib/agreement-text.ts`); a lawyer has to check it.
- Clients have hourly rates by position (Anwalt, Mitarbeiter, Referendar). A new time takes
  the rate agreed for the case, else the client's for the person's position, else that of
  the Kanzlei for the position. Recorded times keep their rate unless the form says otherwise.
- The fees are in `features/billing/lib/fee-schedule.ts`, as of 1 June 2025, with the
  common numbers of the Vergütungsverzeichnis. Other fees are added as a free line. Mandates
  from before that day are billed by older fees (§ 60 RVG), which are not included; the
  draft warns about it. The tests compare the table with the official one.
- Issuing gives an invoice the next number of the year (`2026-0001`) and saves it as a PDF
  in the case, where it can be shared with the client. After that it can't be changed, only
  cancelled by a cancellation invoice.
- A final invoice deducts what was paid on advance invoices, with its VAT (§ 14 Abs. 5
  UStG). The advances are then settled and take no more payments.
- Clients can't be deleted while their invoices have to be kept (eight years, § 14b UStG).
- Invoices are plain PDFs, not e-invoices (XRechnung, ZUGFeRD). Between businesses these
  become mandatory in 2027 or 2028, depending on turnover.

## Controlling

`/controlling` shows owners and admins the figures of the Kanzlei; other members can't open
it. The tab and the period are in the address (`?tab=revenue&period=quarter`).

| Tab             | Shows                                                                       |
| --------------- | --------------------------------------------------------------------------- |
| `revenue`       | Fees and payments by month, client, legal area and responsible person       |
| `utilization`   | Recorded and billable hours of each person against their weekly hours       |
| `receivables`   | Open invoices by how long they are overdue, always as of today              |
| `profitability` | Fees, hours, cost and result by client or case                              |
| `time`          | Hours per case and what is still to be billed                               |
| `statistics`    | New and closed cases, durations, days until payment, time by activity       |

- Revenue is the net of interim and final invoices on their issue date, without court fees
  passed on. Advances count only through the final invoice; until then they are shown apart.
  A cancellation is deducted on the day it was issued.
- Weekly hours and the internal cost per hour are set on the `utilization` tab. The cost
  applies to all times of a person, including old ones. Where it is missing, cost and result
  show a dash.
- The working time counts Monday to Friday up to today without national holidays. Vacation,
  illness and regional holidays are not known to the app.
- Every table can be saved as a CSV file for German spreadsheets; the PDF report has all
  figures of the period.

## AI and workflows

Owners and admins set up both at `/automation`; the code is in `features/ai` and
`features/workflows`.

AI is optional and off until an owner or admin confirms the legal requirements (data
processing agreement, confidentiality under § 43e BRAO, privacy notice) and switches it on.
It uses [Mistral AI](https://mistral.ai) through the EU endpoint, which needs a paid plan.
Set `MISTRAL_API_KEY` in `.env` and check it with `bun run ai:check`, which sends an
invented letter. Without the key everything else keeps working.

- For a document whose text was read, AI writes a summary and suggests a category, a title
  and dates. This can start by itself after reading. The category is only entered without
  asking if the Kanzlei wants that, and only for documents filed as "Sonstiges".
- Deadlines are suggestions with the passage they come from; it is marked if it isn't in
  the text. AI never calculates: the app does, with its own list of statutory periods.
  A suggestion opens the deadline form (`/tasks/new?suggestion=<id>`), and the saved
  deadline still needs a second person's check.
- Drafts help when writing or changing a document, also as an answer to another one
  (`/documents/new?reply=<id>`). The client's name and address are filled in afterwards by
  the app, but texts of documents are sent as they are, names included. Gaps are marked
  `{{ergänzen: …}}` and have to be filled before saving.
- A Kanzlei can make 300 requests a day.

Workflows create tasks and follow-ups when something happens: a client is accepted, a case
is opened or closed, a document is filed, or a client sends documents or an intake. They
never create deadlines and run once per case, document, client or intake. Days on weekends
and nationwide holidays move to the next workday.

## Versions

Every change to a client, case, document, deadline or task is saved as a version with time,
action (created, updated, deleted), person and the values before and after. Each record
shows its own versions; `/versions` lists all of the Kanzlei, also those of deleted
documents.

- Versions include contacts, opponents, parties, notes and communication. They start with
  the first change after this feature was added; reading isn't a change.
- File contents stay in the file versions of the document; a version names the file only.
- All members of the Kanzlei see versions, clients never do.
- Old values stay until the client is deleted, then all versions of the client and their
  cases, documents and tasks are deleted as well. Only the access log proves the deletion.
- The client's data export contains them without opponents and parties.

## License

advoc8.me is licensed under the [GNU Affero General Public License, version 3](LICENSE)
(`AGPL-3.0-only`). You may use, change and share it under its terms. Anyone who offers a
changed version over a network has to offer its users the source code of that version
(section 13).
