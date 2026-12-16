import { Elysia } from "elysia"
import { z } from "zod"
import { getAuth, type Auth } from "@/features/auth/lib/auth"
import { findSettings } from "@/features/billing/lib/billing-access"
import { BillingError, billingHttpStatus } from "@/features/billing/lib/billing-error"
import {
  addPayment,
  cancelInvoice,
  createInvoice,
  discardDraft,
  getInvoice,
  issueInvoice,
  listInvoices,
  reversePayment,
  saveDraft,
} from "@/features/billing/lib/invoice-service"
import {
  findOrganizationRates,
  getClientRates,
  saveClientRates,
  saveOrganizationRates,
} from "@/features/billing/lib/rate-service"
import {
  createAgreement,
  getTerms,
  saveSettings,
  saveTerms,
} from "@/features/billing/lib/terms-service"
import {
  createTime,
  deleteTime,
  discardTimer,
  listTimers,
  listTimes,
  pauseTimer,
  startTimer,
  updateTime,
} from "@/features/billing/lib/time-service"
import {
  billingErrorSchema,
  cancelInvoiceSchema,
  caseTermsSchema,
  clientRatesSchema,
  createInvoiceSchema,
  createTimeSchema,
  draftSchema,
  invoiceDetailSchema,
  invoiceListSchema,
  invoiceQuerySchema,
  issueSchema,
  paymentInputSchema,
  ratesSchema,
  saveClientRatesSchema,
  saveTermsSchema,
  settingsAnswerSchema,
  settingsSchema,
  timeListSchema,
  timeQuerySchema,
  timerSchema,
  updateTimeSchema,
} from "@/features/billing/types/billing"
import { findStaff } from "@/features/clients/lib/client-access"
import { DocumentError } from "@/features/documents/lib/document-error"
import { getDb, type Database } from "@/lib/db"

const errors = {
  400: billingErrorSchema,
  401: billingErrorSchema,
  403: billingErrorSchema,
  404: billingErrorSchema,
  409: billingErrorSchema,
  500: billingErrorSchema,
}
const idParams = z.object({ id: z.string() })
const caseParams = z.object({ caseId: z.string() })
const clientParams = z.object({ clientId: z.string() })
const paymentParams = z.object({ id: z.string(), paymentId: z.string() })
const ok = { ...errors, 200: z.object({ ok: z.literal(true) }) }
const detail = (summary: string) => ({ summary, tags: ["Billing"] })

async function done(work: Promise<unknown>) {
  await work
  return { ok: true as const }
}

/** Times, fee agreements, invoices and payments, for all members of the Kanzlei. */
export const createBillingApi = (resolveDeps: () => { auth: Auth; db: Database }) =>
  new Elysia({ name: "billing", prefix: "/billing" })
    .onError(({ error, status }) => {
      if (error instanceof BillingError) {
        return status(billingHttpStatus[error.code], { code: error.code })
      }
      // Invoices and agreements are saved as documents of the case.
      if (error instanceof DocumentError) {
        return error.code === "INVALID_REFERENCE"
          ? status(404, { code: "NOT_FOUND" })
          : status(500, { code: "FAILED" })
      }
    })
    .resolve(async ({ request: { headers } }) => {
      const { auth, db } = resolveDeps()
      const session = await auth.api.getSession({ headers })
      if (!session) throw new BillingError("UNAUTHORIZED")
      const staff = await findStaff(db, session.user.id, session.session.activeOrganizationId)
      if (!staff) throw new BillingError("FORBIDDEN")
      return { db, staff }
    })
    .get(
      "/settings",
      async ({ db, staff }) => ({
        settings: await findSettings(db, staff),
        canManage: staff.canManage,
      }),
      {
        response: { ...errors, 200: settingsAnswerSchema },
        detail: detail("Read what the Kanzlei prints on its invoices"),
      }
    )
    .put("/settings", async ({ db, staff, body }) => done(saveSettings(db, staff, body)), {
      body: settingsSchema,
      response: ok,
      detail: detail("Change the invoice details (owners and admins)"),
    })
    .get("/rates", async ({ db, staff }) => findOrganizationRates(db, staff), {
      response: { ...errors, 200: ratesSchema },
      detail: detail("Read the usual hourly rates of the Kanzlei by position"),
    })
    .put("/rates", async ({ db, staff, body }) => done(saveOrganizationRates(db, staff, body)), {
      body: ratesSchema,
      response: ok,
      detail: detail("Change the usual hourly rates (owners and admins)"),
    })
    .get(
      "/clients/:clientId/rates",
      async ({ db, staff, params }) => getClientRates(db, staff, params.clientId),
      {
        params: clientParams,
        response: { ...errors, 200: clientRatesSchema },
        detail: detail("Read a client's hourly rates by position"),
      }
    )
    .put(
      "/clients/:clientId/rates",
      async ({ db, staff, params, body }) =>
        done(saveClientRates(db, staff, params.clientId, body)),
      {
        params: clientParams,
        body: saveClientRatesSchema,
        response: ok,
        detail: detail("Change a client's hourly rates by position"),
      }
    )
    .get("/terms/:caseId", async ({ db, staff, params }) => getTerms(db, staff, params.caseId), {
      params: caseParams,
      response: { ...errors, 200: caseTermsSchema },
      detail: detail("Read how a case is billed"),
    })
    .put(
      "/terms/:caseId",
      async ({ db, staff, params, body }) => done(saveTerms(db, staff, params.caseId, body)),
      {
        params: caseParams,
        body: saveTermsSchema,
        response: ok,
        detail: detail("Change how a case is billed"),
      }
    )
    .post(
      "/terms/:caseId/agreement",
      async ({ db, staff, params }) => {
        const { id } = await createAgreement(db, staff, params.caseId)
        return { id }
      },
      {
        params: caseParams,
        response: { ...errors, 200: idParams },
        detail: detail("Write the fee agreement as a Word document"),
      }
    )
    .get("/times", async ({ db, staff, query }) => listTimes(db, staff, query), {
      query: timeQuerySchema,
      response: { ...errors, 200: timeListSchema },
      detail: detail("List recorded times by client, case, person and state"),
    })
    .post("/times", async ({ db, staff, body }) => createTime(db, staff, body), {
      body: createTimeSchema,
      response: { ...errors, 200: idParams },
      detail: detail("Record time for a case or a client, from a timer or by hand"),
    })
    .patch(
      "/times/:id",
      async ({ db, staff, params, body }) => done(updateTime(db, staff, params.id, body)),
      {
        params: idParams,
        body: updateTimeSchema,
        response: ok,
        detail: detail("Change a time that isn't billed yet"),
      }
    )
    .delete(
      "/times/:id",
      async ({ db, staff, params }) => done(deleteTime(db, staff, params.id)),
      { params: idParams, response: ok, detail: detail("Delete a time that isn't billed yet") }
    )
    .get("/timers", async ({ db, staff }) => listTimers(db, staff), {
      response: { ...errors, 200: z.array(timerSchema) },
      detail: detail("List the user's own timers"),
    })
    .post(
      "/timers/:caseId/start",
      async ({ db, staff, params }) => done(startTimer(db, staff, params.caseId)),
      {
        params: caseParams,
        response: ok,
        detail: detail("Start the timer of a case and pause the running one"),
      }
    )
    .post(
      "/timers/:caseId/pause",
      async ({ db, staff, params }) => done(pauseTimer(db, staff, params.caseId)),
      { params: caseParams, response: ok, detail: detail("Pause the timer of a case") }
    )
    .delete(
      "/timers/:caseId",
      async ({ db, staff, params }) => done(discardTimer(db, staff, params.caseId)),
      { params: caseParams, response: ok, detail: detail("Discard the timer of a case") }
    )
    .get("/invoices", async ({ db, staff, query }) => listInvoices(db, staff, query), {
      query: invoiceQuerySchema,
      response: { ...errors, 200: invoiceListSchema },
      detail: detail("List invoices and what is still to be paid"),
    })
    .post("/invoices", async ({ db, staff, body }) => createInvoice(db, staff, body), {
      body: createInvoiceSchema,
      response: { ...errors, 200: idParams },
      detail: detail("Draft an advance, interim or final invoice"),
    })
    .get("/invoices/:id", async ({ db, staff, params }) => getInvoice(db, staff, params.id), {
      params: idParams,
      response: { ...errors, 200: invoiceDetailSchema },
      detail: detail("Read an invoice with its calculation and payments"),
    })
    .put(
      "/invoices/:id",
      async ({ db, staff, params, body }) => done(saveDraft(db, staff, params.id, body)),
      { params: idParams, body: draftSchema, response: ok, detail: detail("Change a draft") }
    )
    .delete(
      "/invoices/:id",
      async ({ db, staff, params }) => done(discardDraft(db, staff, params.id)),
      { params: idParams, response: ok, detail: detail("Discard a draft") }
    )
    .post(
      "/invoices/:id/issue",
      async ({ db, staff, params, body }) =>
        done(issueInvoice(db, staff, params.id, body.expectedDue)),
      {
        params: idParams,
        body: issueSchema,
        response: ok,
        detail: detail("Issue a draft: give it a number and save it as a PDF"),
      }
    )
    .post(
      "/invoices/:id/cancel",
      async ({ db, staff, params, body }) => cancelInvoice(db, staff, params.id, body.reason),
      {
        params: idParams,
        body: cancelInvoiceSchema,
        response: { ...errors, 200: idParams },
        detail: detail("Cancel an issued invoice with a cancellation invoice"),
      }
    )
    .post(
      "/invoices/:id/payments",
      async ({ db, staff, params, body }) => done(addPayment(db, staff, params.id, body)),
      {
        params: idParams,
        body: paymentInputSchema,
        response: ok,
        detail: detail("Record a payment or a refund"),
      }
    )
    .post(
      "/invoices/:id/payments/:paymentId/reverse",
      async ({ db, staff, params }) =>
        done(reversePayment(db, staff, params.id, params.paymentId)),
      {
        params: paymentParams,
        response: ok,
        detail: detail("Reverse a payment recorded by mistake"),
      }
    )

export const billingApi = createBillingApi(() => ({ auth: getAuth(), db: getDb() }))
