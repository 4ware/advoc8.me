import { beforeEach, describe, expect, test } from "bun:test"
import { eq } from "drizzle-orm"
import { Elysia } from "elysia"
import { createAuthApi } from "@/features/auth/api"
import { createAuth } from "@/features/auth/lib/auth"
import { createBillingApi } from "@/features/billing/api"
import { getInvoicesRetainedUntil } from "@/features/billing/lib/invoice-retention"
import {
  defaultTerms,
  type BillingSettings,
  type InvoiceDetail,
  type InvoiceItem,
  type TimeEntry,
} from "@/features/billing/types/billing"
import { createCaseApi } from "@/features/cases/api"
import { createClientApi } from "@/features/clients/api"
import { getToday } from "@/features/clients/lib/retention"
import { emptyClient } from "@/features/clients/types/client"
import { createDocumentApi } from "@/features/documents/api"
import { createTeamApi } from "@/features/team/api"
import { addDays } from "@/lib/day"
import type { Database } from "@/lib/db"
import { caseTimer, client, invoice, invoiceCounter } from "@/lib/db/schema"
import { createTestDb } from "@/tests/db"
import { clearSentEmails, sentEmails } from "@/tests/email"
import { storedFiles } from "@/tests/storage"

const baseURL = "http://localhost:3000"
const secret = "test-secret-with-at-least-32-characters"
const password = "sicheres-passwort"
const today = getToday()
const year = today.slice(0, 4)

let db: Database
let app: { handle: (request: Request) => Promise<Response> }
let cookie: string
let clientId: string
let caseId: string

beforeEach(async () => {
  clearSentEmails()
  storedFiles.clear()
  db = await createTestDb()
  const auth = createAuth({ db, secret, baseURL })
  const deps = () => ({ auth, db, secret, baseURL })
  app = new Elysia({ prefix: "/api" })
    .use(createAuthApi(() => auth))
    .use(createTeamApi(deps))
    .use(createClientApi(deps))
    .use(createCaseApi(deps))
    .use(createDocumentApi(deps))
    .use(createBillingApi(deps))
  cookie = await found("julia@advoc8.test")
  clientId = await addClient("Schmidt")
  caseId = await addCase()
})

const send = (method: string, path: string, body?: object, as = cookie) =>
  app.handle(
    new Request(`${baseURL}/api${path}`, {
      method,
      headers: {
        origin: baseURL,
        cookie: as,
        ...(body ? { "content-type": "application/json" } : {}),
      },
      body: body && JSON.stringify(body),
    })
  )
const cookieOf = (response: Response) =>
  response.headers.getSetCookie().map((value) => value.split(";")[0]).join("; ")
const linkInEmail = () =>
  new URL(sentEmails.at(-1)!.text.match(/http:\/\/localhost:3000\S+/)![0])
const codeOf = async (response: Promise<Response>) => (await (await response).json()).code

async function found(email: string, organizationName = "Kanzlei Westend") {
  await send("POST", "/auth/sign-up/email", { organizationName, name: "Julia Meyer", email, password }, "")
  return cookieOf(await app.handle(new Request(linkInEmail())))
}

async function joinTeam() {
  const email = "lukas@advoc8.test"
  await send("POST", "/team/invitations", { email, position: "trainee", isAdmin: false })
  const { searchParams } = linkInEmail()
  await send("POST", "/auth/sign-up/email", {
    email,
    name: "Lukas Weber",
    password,
    invitationId: searchParams.get("id"),
    invitationToken: searchParams.get("token"),
  }, "")
  return cookieOf(await send("POST", "/auth/sign-in/email", { email, password }, ""))
}

async function create(path: string, values: object, as = cookie): Promise<string> {
  const response = await send("POST", path, values, as)
  expect(response.status).toBe(200)
  return (await response.json()).id
}
const address = { street: "Parkweg 3", postalCode: "60323", city: "Frankfurt am Main" }
const addClient = (lastName: string, opponents: string[] = []) =>
  create("/clients", { ...emptyClient, ...address, lastName, opponents })
const caseValues = (more: object = {}) => ({
  clientId,
  title: "Schmidt ./. Nordbau",
  area: "labor",
  description: "",
  responsibleUserId: "",
  openedOn: today,
  opponents: [],
  ...more,
})
const addCase = (more: object = {}) => create("/cases", caseValues(more))

const settings: BillingSettings = {
  street: "Bockenheimer Landstraße 10",
  postalCode: "60323",
  city: "Frankfurt am Main",
  taxNumber: "DE123456789",
  vatMode: "standard",
  accountHolder: "",
  iban: "DE89 3704 0044 0532 0130 00",
  bankName: "",
  paymentDays: 14,
}
const hourly = { ...defaultTerms, model: "hourly" as const, hourlyRate: 300_00 }
const saveSettings = (more: object = {}, as = cookie) =>
  send("PUT", "/billing/settings", { ...settings, ...more }, as)
const everyone = (rate: number) => ({ lawyer: rate, employee: rate, trainee: rate })
const clientRates = { lawyer: 320_00, employee: null, trainee: 120_00 }
const saveUsual = (rates: object, as = cookie) => send("PUT", "/billing/rates", rates, as)
const saveRates = (rates: object, applyRate = false, as = cookie) =>
  send("PUT", `/billing/clients/${clientId}/rates`, { rates, applyRate }, as)
const saveTerms = (terms: object, applyRate = false) =>
  send("PUT", `/billing/terms/${caseId}`, { terms, applyRate })
const timeValues = (more: object = {}) => ({
  caseId,
  performedOn: today,
  activity: "drafting",
  description: "Klageschrift entworfen",
  minutes: 61,
  billable: true,
  hourlyRate: null,
  fromTimer: false,
  ...more,
})
const addTime = (more: object = {}, as = cookie) => create("/billing/times", timeValues(more), as)
const listTimes = async (query = ""): Promise<{ entries: TimeEntry[]; total: number; minutes: number; billableMinutes: number }> =>
  (await send("GET", `/billing/times?${query}`)).json()
const draft = (kind = "final") => create("/billing/invoices", { caseId, kind })
const read = async (id: string): Promise<InvoiceDetail> =>
  (await send("GET", `/billing/invoices/${id}`)).json()
const fee = (amount: number): InvoiceItem => ({ type: "custom", label: "Honorar", amount, taxable: true })
const save = (id: string, items: InvoiceItem[], more: object = {}) =>
  send("PUT", `/billing/invoices/${id}`, {
    items,
    entryIds: [],
    serviceFrom: today,
    serviceTo: today,
    introduction: "",
    ...more,
  })
const issue = (id: string, expectedDue: number) =>
  send("POST", `/billing/invoices/${id}/issue`, { expectedDue })
async function issued(kind: string, net: number) {
  const id = await draft(kind)
  await save(id, [fee(net)])
  expect((await issue(id, (await read(id)).due)).status).toBe(200)
  return id
}
const pay = (id: string, amount: number, more: object = {}) =>
  send("POST", `/billing/invoices/${id}/payments`, {
    kind: "received",
    amount,
    paidOn: today,
    note: "",
    ...more,
  })
const cancel = (id: string) => send("POST", `/billing/invoices/${id}/cancel`, { reason: "Falscher Betrag" })
const listInvoices = async (query = "view=all") =>
  (await send("GET", `/billing/invoices?${query}`)).json()

describe("settings and terms", () => {
  test("only owners and admins change the invoice details", async () => {
    const member = await joinTeam()
    expect(await codeOf(saveSettings({}, member))).toBe("FORBIDDEN")
    expect((await saveSettings({ iban: "DE00 1234" })).status).toBe(422)
    expect((await saveSettings()).status).toBe(200)
    const answer = await (await send("GET", "/billing/settings", undefined, member)).json()
    expect(answer).toEqual({
      canManage: false,
      settings: { ...settings, iban: "DE89370400440532013000" },
    })
  })

  test("a case is billed by the RVG until something else is agreed", async () => {
    await saveUsual(everyone(250_00))
    const readTerms = async () => (await send("GET", `/billing/terms/${caseId}`)).json()
    expect(await readTerms()).toEqual({ ...defaultTerms, rates: everyone(250_00) })
    expect((await saveTerms({ ...defaultTerms, model: "flat" })).status).toBe(422)
    expect(await codeOf(saveTerms({ ...hourly, agreedOn: addDays(today, 1) }))).toBe("INVALID_DATE")
    await saveTerms({ ...hourly, agreedOn: today })
    expect(await readTerms()).toEqual({
      ...hourly,
      agreedOn: today,
      rates: everyone(300_00),
    })
  })

  test("writes the fee agreement with the notice of § 3a RVG", async () => {
    const path = `/billing/terms/${caseId}/agreement`
    expect(await codeOf(send("POST", path))).toBe("SETTINGS_MISSING")
    await saveSettings()
    await saveTerms(hourly)
    const { id } = await (await send("POST", path)).json()
    const document = await (await send("GET", `/documents/${id}`)).json()
    expect(document).toMatchObject({ title: "Vergütungsvereinbarung", caseId })
    expect(JSON.stringify(document)).toContain("nicht mehr als die gesetzliche Vergütung erstatten")
  })
})

describe("times", () => {
  test("take the rate of the case and add up", async () => {
    await saveTerms(hourly)
    await addTime()
    await addTime({ minutes: 30, billable: false, hourlyRate: 100_00 })
    const { entries, ...sums } = await listTimes(`caseId=${caseId}`)
    expect(sums).toEqual({ total: 2, minutes: 91, billableMinutes: 61 })
    expect(entries.map(({ hourlyRate }) => hourlyRate).sort()).toEqual([100_00, 300_00])
    expect((await listTimes("state=unbilled")).total).toBe(1)
    expect(await codeOf(send("POST", "/billing/times", timeValues({ performedOn: addDays(today, 1) })))).toBe("INVALID_DATE")
  })

  test("a new rate applies to open times only if wanted", async () => {
    await saveTerms(hourly)
    await addTime()
    await saveTerms({ ...hourly, hourlyRate: 350_00 })
    expect((await listTimes()).entries[0].hourlyRate).toBe(300_00)
    await saveTerms({ ...hourly, hourlyRate: 350_00 }, true)
    expect((await listTimes()).entries[0].hourlyRate).toBe(350_00)
  })

  test("colleagues can't change someone else's times, admins can", async () => {
    const member = await joinTeam()
    const own = await addTime({}, member)
    const other = await addTime()
    const values = timeValues({ minutes: 5 })
    expect(await codeOf(send("PATCH", `/billing/times/${other}`, values, member))).toBe("FORBIDDEN")
    expect((await send("PATCH", `/billing/times/${own}`, values)).status).toBe(200)
    expect((await send("DELETE", `/billing/times/${own}`, undefined, member)).status).toBe(200)
  })
})

describe("times without a case", () => {
  const forClient = (more: object = {}) => timeValues({ caseId: undefined, clientId, ...more })
  const addForClient = (more: object = {}, as = cookie) =>
    create("/billing/times", forClient(more), as)
  const assign = (id: string, more: object = {}, as = cookie) =>
    send("PATCH", `/billing/times/${id}`, forClient({ caseId, ...more }), as)

  test("take the client's rate and are listed with the client", async () => {
    await saveUsual(everyone(250_00))
    await saveRates(clientRates)
    const id = await addForClient()
    await addTime()
    expect((await listTimes(`clientId=${clientId}`)).total).toBe(2)
    expect((await listTimes(`caseId=${caseId}`)).total).toBe(1)
    const { entries, total } = await listTimes("state=unassigned")
    expect(total).toBe(1)
    expect(entries[0]).toMatchObject({
      id,
      clientId,
      clientName: "Schmidt",
      caseId: null,
      caseReference: null,
      hourlyRate: 320_00,
      canEdit: true,
    })
    // The case is billed by the RVG, but this time still has to be dealt with.
    expect((await listTimes("state=unbilled")).entries.map((entry) => entry.id)).toEqual([id])
    await saveRates({ ...clientRates, lawyer: 400_00 }, true)
    expect((await listTimes("state=unassigned")).entries[0].hourlyRate).toBe(400_00)
  })

  test("are billed only once assigned, at the rate of the case", async () => {
    await saveTerms(hourly)
    const id = await addForClient()
    const entryIds = async () => {
      const invoiceId = await draft()
      const { draft: content } = await (await send("GET", `/billing/invoices/${invoiceId}`)).json()
      await send("DELETE", `/billing/invoices/${invoiceId}`)
      return content.entryIds
    }
    expect(await entryIds()).toEqual([])
    // Changing it doesn't need a case.
    expect((await send("PATCH", `/billing/times/${id}`, forClient({ minutes: 30 }))).status).toBe(200)
    expect((await listTimes("state=unassigned")).minutes).toBe(30)
    expect((await assign(id)).status).toBe(200)
    expect((await listTimes("state=unassigned")).total).toBe(0)
    expect((await listTimes(`caseId=${caseId}`)).entries[0]).toMatchObject({ id, hourlyRate: 300_00 })
    expect(await entryIds()).toEqual([id])
    const { log } = await (await send("GET", `/cases/${caseId}`)).json()
    expect(log.map(({ action }: { action: string }) => action)).toContain("time-added")
  })

  test("only go to a case of the same client, and stay there", async () => {
    const id = await addForClient()
    const otherClient = await addClient("Lindner")
    const otherCase = await addCase({ clientId: otherClient, title: "Lindner" })
    expect(await codeOf(assign(id, { caseId: otherCase }))).toBe("NOT_FOUND")
    expect((await listTimes("state=unassigned")).total).toBe(1)
    await assign(id)
    const second = await addCase({ title: "Zweite Akte" })
    expect(await codeOf(assign(id, { caseId: second }))).toBe("HAS_CASE")
  })

  test("need exactly one of client and case, and a case for the timer", async () => {
    for (const more of [{ clientId: undefined }, { caseId }, { fromTimer: true }]) {
      const response = await send("POST", "/billing/times", forClient(more))
      expect(response.ok).toBe(false)
    }
    expect((await listTimes()).total).toBe(0)
  })

  test("are protected like others", async () => {
    const member = await joinTeam()
    const stranger = await found("eva@advoc8.test", "Kanzlei Ost")
    const id = await addForClient()
    expect(await codeOf(assign(id, {}, member))).toBe("FORBIDDEN")
    expect(await codeOf(assign(id, {}, stranger))).toBe("NOT_FOUND")
    expect((await send("DELETE", `/billing/times/${id}`, undefined, stranger)).status).toBe(404)
    expect((await send("POST", "/billing/times", forClient(), stranger)).status).toBe(404)
    expect(await (await send("GET", "/billing/times", undefined, stranger)).json()).toMatchObject({ total: 0 })
    expect((await send("DELETE", `/billing/times/${id}`)).status).toBe(200)
  })

  test("are in the export", async () => {
    await addForClient({ description: "Erstgespräch" })
    const { data } = await (await send("POST", `/clients/${clientId}/export`)).json()
    expect(data.Abrechnung.Zeiten).toMatchObject([{ Beschreibung: "Erstgespräch" }])
  })
})

describe("client rates", () => {
  const byClient = { ...hourly, hourlyRate: 0 }
  const rateOf = async (id: string) =>
    (await listTimes()).entries.find((entry) => entry.id === id)?.hourlyRate

  test("depend on the position of who works", async () => {
    const trainee = await joinTeam()
    await saveUsual(everyone(250_00))
    expect((await saveRates(clientRates)).status).toBe(200)
    expect(await (await send("GET", `/billing/clients/${clientId}/rates`)).json()).toEqual({
      rates: clientRates,
      usualRates: everyone(250_00),
    })
    await saveTerms(byClient)
    expect(await (await send("GET", `/billing/terms/${caseId}`)).json()).toMatchObject({
      hourlyRate: 0,
      rates: { lawyer: 320_00, employee: 250_00, trainee: 120_00 },
    })
    expect(await rateOf(await addTime())).toBe(320_00)
    const own = await addTime({}, trainee)
    expect(await rateOf(own)).toBe(120_00)
    // Still the trainee's work when the lawyer corrects it.
    await send("PATCH", `/billing/times/${own}`, timeValues({ minutes: 5 }))
    expect(await rateOf(own)).toBe(120_00)
    // A rate agreed for the case goes first, one entered by hand before all.
    await saveTerms(hourly)
    expect(await rateOf(await addTime({}, trainee))).toBe(300_00)
    expect(await rateOf(await addTime({ hourlyRate: 99_00 }))).toBe(99_00)
  })

  test("change recorded times only if wanted, and never billed ones", async () => {
    const trainee = await joinTeam()
    await saveUsual(everyone(250_00))
    await saveTerms(byClient)
    const billed = await addTime()
    await draft()
    const [lawyer, other] = [await addTime(), await addTime({}, trainee)]
    await saveRates(clientRates)
    expect(await rateOf(lawyer)).toBe(250_00)
    await saveRates(clientRates, true)
    expect(await rateOf(lawyer)).toBe(320_00)
    expect(await rateOf(other)).toBe(120_00)
    expect(await rateOf(billed)).toBe(250_00)
  })

  test("leave cases with their own rate alone", async () => {
    await saveTerms(hourly)
    const id = await addTime()
    await saveRates(clientRates, true)
    expect(await rateOf(id)).toBe(300_00)
  })

  test("without any rate, hourly billing is refused", async () => {
    const trainee = await joinTeam()
    expect(await codeOf(saveTerms(byClient))).toBe("RATE_MISSING")
    await saveRates({ ...clientRates, trainee: null })
    expect((await saveTerms(byClient)).status).toBe(200)
    expect(await codeOf(send("POST", "/billing/times", timeValues(), trainee))).toBe("RATE_MISSING")
    await addTime({ billable: false }, trainee)
  })

  test("are in the fee agreement and the export", async () => {
    await saveSettings()
    await saveUsual(everyone(250_00))
    await saveRates(clientRates)
    await saveTerms(byClient)
    const { id } = await (await send("POST", `/billing/terms/${caseId}/agreement`)).json()
    const agreement = JSON.stringify(await (await send("GET", `/documents/${id}`)).json())
    expect(agreement.replace(/\s/g, " ")).toContain("Anwalt 320,00 €, Mitarbeiter 250,00 €, Referendar 120,00 €")
    const { data } = await (await send("POST", `/clients/${clientId}/export`)).json()
    expect(data.Abrechnung.Stundensätze).toHaveLength(2)
  })

  test("fall back to the usual ones, which only admins change", async () => {
    const trainee = await joinTeam()
    expect(await codeOf(saveUsual(clientRates, trainee))).toBe("FORBIDDEN")
    expect((await saveUsual(clientRates)).status).toBe(200)
    expect(await (await send("GET", "/billing/rates", undefined, trainee)).json()).toEqual(clientRates)
    await saveTerms(byClient)
    const id = await addTime({}, trainee)
    expect(await rateOf(id)).toBe(120_00)
    // New usual rates are for new times.
    await saveUsual(everyone(200_00))
    expect(await rateOf(id)).toBe(120_00)
    expect(await rateOf(await addTime({}, trainee))).toBe(200_00)
  })

  test("are closed to other Kanzleien", async () => {
    const stranger = await found("eva@advoc8.test", "Kanzlei Ost")
    expect((await saveRates(clientRates, false, stranger)).status).toBe(404)
    expect((await send("GET", `/billing/clients/${clientId}/rates`, undefined, stranger)).status).toBe(404)
  })
})

describe("timers", () => {
  const listTimers = async (as = cookie) => (await send("GET", "/billing/timers", undefined, as)).json()
  const start = (id: string) => send("POST", `/billing/timers/${id}/start`)

  test("only one runs at a time, and the others keep their time", async () => {
    const second = await addCase({ title: "Zweite Akte" })
    await start(caseId)
    await db.update(caseTimer).set({ startedAt: new Date(Date.now() - 600_000) })
    await start(second)
    const [running, paused] = await listTimers()
    expect(running).toMatchObject({ caseId: second, isRunning: true })
    expect(paused).toMatchObject({ caseId, isRunning: false })
    expect(Math.abs(paused.seconds - 600)).toBeLessThan(5)
    // Starting it again goes on from there.
    await start(caseId)
    expect((await listTimers())[0]).toMatchObject({ caseId, isRunning: true })
    expect((await listTimers())[0].seconds).toBeGreaterThan(594)
  })

  test("are private and booked only once", async () => {
    const member = await joinTeam()
    await start(caseId)
    expect(await listTimers(member)).toEqual([])
    await addTime({ fromTimer: true })
    expect(await listTimers()).toEqual([])
    expect(await codeOf(send("POST", "/billing/times", timeValues({ fromTimer: true })))).toBe("NO_TIMER")
    expect((await listTimes()).total).toBe(1)
  })

  test("don't start in a closed case", async () => {
    await send("POST", `/cases/${caseId}/status`, { status: "closed", note: "" })
    expect(await codeOf(start(caseId))).toBe("CASE_CLOSED")
  })
})

describe("invoices", () => {
  test("need the details the law asks for", async () => {
    const id = await draft()
    await save(id, [fee(100_00)])
    expect(await codeOf(issue(id, 119_00))).toBe("SETTINGS_MISSING")
    await saveSettings()
    await db.update(client).set({ street: "" })
    expect(await codeOf(issue(id, 119_00))).toBe("ADDRESS_MISSING")
    await db.update(client).set({ street: "Parkweg 3" })
    await save(id, [fee(100_00)], { serviceFrom: "" })
    expect(await codeOf(issue(id, 119_00))).toBe("PERIOD_MISSING")
    await save(id, [fee(100_00)], { serviceTo: addDays(today, 1) })
    expect(await codeOf(issue(id, 119_00))).toBe("INVALID_DATE")
    await save(id, [])
    expect(await codeOf(issue(id, 0))).toBe("EMPTY")
    await save(id, [fee(100_00)])
    expect(await codeOf(issue(id, 100_00))).toBe("CHANGED")
    // None of this used up a number or left a file behind.
    expect(await db.select().from(invoiceCounter)).toEqual([])
    expect(storedFiles.size).toBe(0)
    expect((await issue(id, 119_00)).status).toBe(200)
    expect(await read(id)).toMatchObject({
      number: `${year}-0001`,
      status: "issued",
      dueOn: addDays(today, 14),
      open: 119_00,
      draft: null,
    })
  })

  test("suggest the RVG fees for the value", async () => {
    await saveSettings()
    await saveTerms({ ...defaultTerms, disputeValue: 10_000_00 })
    const { calculation } = await read(await draft())
    expect(calculation.lines.map(({ vv, amount }) => [vv, amount])).toEqual([["2300", 847_60], ["7002", 20_00]])
    expect(calculation.gross).toBe(1032_44)
    expect(await codeOf(send("POST", "/billing/invoices", { caseId, kind: "interim" }))).toBe("INTERIM_NOT_HOURLY")
  })

  test("numbers are consecutive, even when issued at the same time", async () => {
    await saveSettings()
    const ids = [await draft(), await draft(), await draft()]
    for (const id of ids) await save(id, [fee(100_00)])
    const answers = await Promise.all(ids.map((id) => issue(id, 119_00)))
    expect(answers.map(({ status }) => status)).toEqual([200, 200, 200])
    const { invoices } = await listInvoices()
    expect(invoices.map(({ number }: InvoiceDetail) => number)).toEqual([`${year}-0003`, `${year}-0002`, `${year}-0001`])
    expect(storedFiles.size).toBe(3)
  })

  test("bill times once, by started intervals, and lock them", async () => {
    await saveSettings()
    await saveTerms(hourly)
    const entry = await addTime()
    await addTime({ billable: false })
    const id = await draft("interim")
    const { draft: content, calculation } = await read(id)
    expect(content).toMatchObject({ entryIds: [entry], serviceFrom: today, serviceTo: today })
    expect(calculation.times[0]).toMatchObject({ minutes: 66, amount: 330_00 })
    expect(await codeOf(send("DELETE", `/billing/times/${entry}`))).toBe("BILLED")
    // A second draft can't take it.
    const second = await draft()
    expect((await read(second)).draft?.entryIds).toEqual([])
    expect(await codeOf(save(second, [], { entryIds: [entry] }))).toBe("TIMES_CHANGED")
    expect((await issue(id, 392_70)).status).toBe(200)
    expect((await listTimes("state=billed")).total).toBe(1)
    expect(await codeOf(save(id, []))).toBe("NOT_A_DRAFT")
    expect(await codeOf(send("DELETE", `/billing/invoices/${id}`))).toBe("NOT_A_DRAFT")
  })

  test("discarding a draft frees its times", async () => {
    await saveTerms(hourly)
    await addTime()
    const id = await draft()
    expect((await listTimes("state=unbilled")).total).toBe(0)
    await send("DELETE", `/billing/invoices/${id}`)
    expect((await listTimes("state=unbilled")).total).toBe(1)
  })

  test("the final invoice deducts what was paid in advance, with its VAT", async () => {
    await saveSettings()
    const advance = await issued("advance", 500_00)
    const unpaid = await issued("advance", 200_00)
    await pay(advance, 300_00)
    const id = await draft()
    await save(id, [fee(1000_00)])
    const { calculation } = await read(id)
    expect(calculation.deductions).toEqual([
      { invoiceId: advance, number: `${year}-0001`, issuedOn: today, net: 252_10, vat: 47_90, gross: 300_00 },
    ])
    expect(calculation.due).toBe(890_00)
    // A payment that arrives meanwhile changes the total.
    await pay(advance, 100_00)
    expect(await codeOf(issue(id, 890_00))).toBe("CHANGED")
    expect((await issue(id, 790_00)).status).toBe(200)
    // The advances are now part of the final invoice and no longer open.
    for (const settled of [advance, unpaid]) {
      expect(await read(settled)).toMatchObject({ open: 0, settledBy: { id, number: `${year}-0003` } })
      expect(await codeOf(pay(settled, 1_00))).toBe("SETTLED")
      expect(await codeOf(cancel(settled))).toBe("SETTLED")
    }
    expect(await listInvoices("view=open")).toMatchObject({ total: 1, openSum: 790_00, overdueSum: 0 })
    // Cancelling the final invoice brings them back.
    expect((await cancel(id)).status).toBe(200)
    expect(await read(advance)).toMatchObject({ open: 195_00, settledBy: null })
  })

  test("advances that were too high are paid back", async () => {
    await saveSettings()
    const advance = await issued("advance", 1000_00)
    await pay(advance, 1190_00)
    const id = await issued("final", 600_00)
    expect((await read(id)).open).toBe(-476_00)
    expect(await codeOf(pay(id, 500_00, { kind: "refunded" }))).toBe("REFUND_TOO_HIGH")
    await pay(id, 476_00, { kind: "refunded" })
    expect((await read(id)).open).toBe(0)
  })

  test("payments are reversed, not deleted", async () => {
    await saveSettings()
    const id = await issued("final", 100_00)
    expect(await codeOf(pay(id, 1_00, { paidOn: addDays(today, 1) }))).toBe("INVALID_DATE")
    await pay(id, 119_00)
    expect(await listInvoices("view=open")).toMatchObject({ total: 0, openSum: 0 })
    expect(await codeOf(cancel(id))).toBe("HAS_PAYMENTS")
    const [{ id: paymentId }] = (await read(id)).payments
    const reverse = () => send("POST", `/billing/invoices/${id}/payments/${paymentId}/reverse`)
    expect((await reverse()).status).toBe(200)
    expect((await reverse()).status).toBe(404)
    expect(await read(id)).toMatchObject({ open: 119_00, payments: [{ reversedBy: "Julia Meyer" }] })
  })

  test("cancelling writes its own invoice and frees the times", async () => {
    await saveSettings()
    await saveTerms(hourly)
    await addTime()
    const id = await draft()
    await issue(id, 392_70)
    const { id: cancellation } = await (await cancel(id)).json()
    expect(await read(id)).toMatchObject({
      status: "cancelled",
      open: 0,
      cancelReason: "Falscher Betrag",
      related: { id: cancellation, number: `${year}-0002` },
    })
    expect(await read(cancellation)).toMatchObject({
      kind: "cancellation",
      due: -392_70,
      open: 0,
      related: { id, number: `${year}-0001` },
    })
    expect(await codeOf(cancel(id))).toBe("NOT_ISSUED")
    expect(await codeOf(cancel(cancellation))).toBe("NOT_ISSUED")
    expect((await listTimes("state=unbilled")).total).toBe(1)
  })

  test("are overdue after the last day of payment", async () => {
    await saveSettings()
    const id = await issued("final", 100_00)
    await db.update(invoice).set({ dueOn: today })
    expect((await read(id)).isOverdue).toBe(false)
    await db.update(invoice).set({ dueOn: addDays(today, -1) })
    expect((await read(id)).isOverdue).toBe(true)
    expect(await listInvoices("view=open&search=schmidt")).toMatchObject({ total: 1, overdueSum: 119_00 })
    expect((await listInvoices("view=all&search=nobody")).total).toBe(0)
  })

  test("their PDF can be found and shared, but not changed or deleted", async () => {
    await saveSettings()
    const id = await issued("final", 100_00)
    const { documentId } = await read(id)
    const path = `/documents/${documentId}`
    const file = await send("GET", `${path}/versions/1/file`)
    expect(Buffer.from(await file.arrayBuffer()).subarray(0, 5).toString()).toBe("%PDF-")
    expect(await codeOf(send("DELETE", path))).toBe("IS_INVOICE")
    const values = { title: "Rechnung", category: "invoice", clientId, caseId }
    expect(await codeOf(send("PATCH", path, { ...values, caseId: "" }))).toBe("IS_INVOICE")
    expect((await send("PATCH", path, values)).status).toBe(200)
  })

  test("small businesses charge no VAT", async () => {
    await saveSettings({ vatMode: "small-business" })
    expect((await read(await issued("final", 100_00))).calculation).toMatchObject({ vat: 0, gross: 100_00 })
  })
})

describe("around billing", () => {
  test("other Kanzleien see and change nothing", async () => {
    await saveSettings()
    const id = await issued("final", 100_00)
    const entry = await addTime()
    const stranger = await found("eva@advoc8.test", "Kanzlei Ost")
    const status = async (method: string, path: string, body?: object) =>
      (await send(method, `/billing${path}`, body, stranger)).status
    expect(await status("GET", `/invoices/${id}`)).toBe(404)
    expect(await status("POST", `/invoices/${id}/cancel`, { reason: "x" })).toBe(404)
    expect(await status("POST", "/invoices", { caseId, kind: "final" })).toBe(404)
    expect(await status("GET", `/terms/${caseId}`)).toBe(404)
    expect(await status("PUT", `/terms/${caseId}`, { terms: hourly, applyRate: false })).toBe(404)
    expect(await status("DELETE", `/times/${entry}`)).toBe(404)
    expect(await status("POST", `/timers/${caseId}/start`)).toBe(404)
    expect(await status("POST", "/times", timeValues())).toBe(404)
    for (const path of ["/invoices?view=all", "/times"]) {
      expect(await (await send("GET", `/billing${path}`, undefined, stranger)).json()).toMatchObject({ total: 0 })
    }
    expect((await send("GET", "/billing/times", undefined, "")).status).toBe(401)
  })

  test("clients with invoices can't be deleted for eight years", async () => {
    await saveSettings()
    const id = await issued("final", 100_00)
    await send("POST", `/cases/${caseId}/status`, { status: "closed", note: "" })
    const longAgo = `${Number(year) - 8}-06-01`
    await db.update(client).set({ status: "ended", endedOn: longAgo }).where(eq(client.id, clientId))
    const remove = () => send("DELETE", `/clients/${clientId}`)
    expect(await codeOf(remove())).toBe("RETAINED_INVOICES")
    const detail = await (await send("GET", `/clients/${clientId}`)).json()
    expect(detail).toMatchObject({ deletable: false, retainedUntil: `${Number(year) + 8}-12-31` })
    await db.update(invoice).set({ issuedOn: longAgo }).where(eq(invoice.id, id))
    expect(await getInvoicesRetainedUntil(db, clientId)).toBe(`${year}-12-31`)
    expect(await codeOf(remove())).toBe("RETAINED_INVOICES")
    await db.update(invoice).set({ issuedOn: `${Number(year) - 9}-12-31` })
    expect((await remove()).status).toBe(200)
    expect(storedFiles.size).toBe(0)
  })

  test("everything is in the history and the export", async () => {
    await saveSettings()
    await addTime()
    const id = await issued("final", 100_00)
    await pay(id, 19_00)
    const { log } = await (await send("GET", `/cases/${caseId}`)).json()
    const actions = log.map(({ action }: { action: string }) => action)
    for (const action of ["time-added", "invoice-drafted", "invoice-issued", "payment-added"]) {
      expect(actions).toContain(action)
    }
    const { data } = await (await send("POST", `/clients/${clientId}/export`)).json()
    expect(data.Abrechnung).toMatchObject({
      Zeiten: [{ Beschreibung: "Klageschrift entworfen" }],
      Rechnungen: [{ Nummer: `${year}-0001`, Status: "Gestellt" }],
      Zahlungen: [{ Rechnung: `${year}-0001` }],
    })
  })
})
