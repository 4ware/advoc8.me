import { beforeEach, describe, expect, test } from "bun:test"
import { eq } from "drizzle-orm"
import { Elysia } from "elysia"
import { createAuthApi } from "@/features/auth/api"
import { createAuth } from "@/features/auth/lib/auth"
import { createBillingApi } from "@/features/billing/api"
import { defaultTerms, type InvoiceDetail } from "@/features/billing/types/billing"
import { createCaseApi } from "@/features/cases/api"
import { createClientApi } from "@/features/clients/api"
import { getToday } from "@/features/clients/lib/retention"
import { emptyClient } from "@/features/clients/types/client"
import { createControllingApi } from "@/features/controlling/api"
import { countWorkdays } from "@/features/controlling/lib/period"
import type {
  CaseFigures,
  Person,
  Receivables,
  Revenue,
  Statistics,
} from "@/features/controlling/types/controlling"
import { createTeamApi } from "@/features/team/api"
import { addDays, addMonths } from "@/lib/day"
import type { Database } from "@/lib/db"
import { invoice, invoicePayment, legalCase, member, user } from "@/lib/db/schema"
import { createTestDb } from "@/tests/db"
import { clearSentEmails, sentEmails } from "@/tests/email"
import { readPdf } from "@/tests/pdf"
import { storedFiles } from "@/tests/storage"

const baseURL = "http://localhost:3000"
const secret = "test-secret-with-at-least-32-characters"
const password = "sicheres-passwort"
const today = getToday()
const month = `${today.slice(0, 7)}-01`
const range = `from=${month}&to=${addDays(addMonths(month, 1), -1)}`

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
    .use(createBillingApi(deps))
    .use(createControllingApi(deps))
  cookie = await found("julia@advoc8.test")
  clientId = await create("/clients", {
    ...emptyClient,
    lastName: "Schmidt",
    street: "Parkweg 3",
    postalCode: "60323",
    city: "Frankfurt am Main",
    opponents: [],
  })
  caseId = await addCase()
  await send("PUT", "/billing/settings", {
    street: "Bockenheimer Landstraße 10",
    postalCode: "60323",
    city: "Frankfurt am Main",
    taxNumber: "DE123456789",
    vatMode: "standard",
    accountHolder: "",
    iban: "DE89 3704 0044 0532 0130 00",
    bankName: "",
    paymentDays: 14,
  })
  await setTerms(caseId)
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

async function found(email: string) {
  await send(
    "POST",
    "/auth/sign-up/email",
    { organizationName: "Kanzlei Westend", name: "Julia Meyer", email, password },
    ""
  )
  return cookieOf(await app.handle(new Request(linkInEmail())))
}
async function joinTeam() {
  const email = "lukas@advoc8.test"
  await send("POST", "/team/invitations", { email, position: "trainee", isAdmin: false })
  const { searchParams } = linkInEmail()
  await send(
    "POST",
    "/auth/sign-up/email",
    {
      email,
      name: "Lukas Weber",
      password,
      invitationId: searchParams.get("id"),
      invitationToken: searchParams.get("token"),
    },
    ""
  )
  return cookieOf(await send("POST", "/auth/sign-in/email", { email, password }, ""))
}
async function create(path: string, values: object, as = cookie): Promise<string> {
  const response = await send("POST", path, values, as)
  expect(response.status).toBe(200)
  return (await response.json()).id
}
const addCase = () =>
  create("/cases", {
    clientId,
    title: "Schmidt ./. Nordbau",
    area: "labor",
    description: "",
    responsibleUserId: "",
    openedOn: today,
    opponents: [],
  })
const setTerms = (id: string) =>
  send("PUT", `/billing/terms/${id}`, {
    terms: { ...defaultTerms, model: "hourly", hourlyRate: 300_00 },
    applyRate: false,
  })
const addTime = (more: object = {}, as = cookie) =>
  create(
    "/billing/times",
    {
      caseId,
      performedOn: today,
      activity: "drafting",
      description: "Klageschrift entworfen",
      minutes: 60,
      billable: true,
      hourlyRate: null,
      fromTimer: false,
      ...more,
    },
    as
  )
const fee = (amount: number, taxable = true) => ({
  type: "custom",
  label: "Honorar",
  amount,
  taxable,
})
async function issue(kind: string, items: object[]) {
  const id = await create("/billing/invoices", { caseId, kind })
  const read = async (): Promise<InvoiceDetail> =>
    (await send("GET", `/billing/invoices/${id}`)).json()
  await send("PUT", `/billing/invoices/${id}`, {
    items,
    entryIds: (await read()).draft?.entryIds ?? [],
    serviceFrom: today,
    serviceTo: today,
    introduction: "",
  })
  const { due } = await read()
  expect((await send("POST", `/billing/invoices/${id}/issue`, { expectedDue: due })).status).toBe(200)
  return id
}
const pay = (id: string, amount: number) =>
  send("POST", `/billing/invoices/${id}/payments`, {
    kind: "received",
    amount,
    paidOn: today,
    note: "",
  })
const cancel = async (id: string) =>
  expect((await send("POST", `/billing/invoices/${id}/cancel`, { reason: "Fehler" })).status).toBe(200)
async function read<T>(path: string, query = range): Promise<T> {
  const response = await send("GET", `/controlling/${path}?${query}`)
  expect(response.status).toBe(200)
  return response.json()
}
const readRevenue = (query?: string) => read<Revenue>("revenue", query)
const readCases = async () => (await read<{ cases: CaseFigures[] }>("cases")).cases
const readPeople = async () => (await read<{ people: Person[] }>("utilization")).people
const userIdOf = async (email: string) =>
  (await db.select({ id: user.id }).from(user).where(eq(user.email, email)))[0].id
const setCapacity = async (email: string, weeklyMinutes: number | null, hourlyCost: number | null) =>
  send("PUT", `/controlling/capacity/${await userIdOf(email)}`, { weeklyMinutes, hourlyCost })

describe("access", () => {
  test("is for owners and admins only", async () => {
    const trainee = await joinTeam()
    for (const path of ["revenue", "utilization", "receivables", "cases", "statistics", "report"]) {
      expect((await send("GET", `/controlling/${path}?${range}`, undefined, trainee)).status).toBe(403)
      expect((await send("GET", `/controlling/${path}?${range}`, undefined, "")).status).toBe(401)
    }
    const capacity = { weeklyMinutes: 60, hourlyCost: 1 }
    const path = `/controlling/capacity/${await userIdOf("lukas@advoc8.test")}`
    expect((await send("PUT", path, capacity, trainee)).status).toBe(403)
  })

  test("shows nothing of another Kanzlei", async () => {
    await addTime()
    await pay(await issue("advance", [fee(100_00)]), 10_00)
    const julia = await userIdOf("julia@advoc8.test")
    cookie = await found("fremd@advoc8.test")
    expect(await readRevenue()).toMatchObject({ fees: 0, received: 0, advances: 0, byClient: [] })
    expect(await readCases()).toEqual([])
    expect(await readPeople()).toHaveLength(1)
    expect(await read<Receivables>("receivables")).toMatchObject({ open: 0, invoices: [] })
    expect(await read<Statistics>("statistics")).toMatchObject({ openCases: 0, newClients: 0, byActivity: [] })
    expect(
      (await send("PUT", `/controlling/capacity/${julia}`, { weeklyMinutes: 60, hourlyCost: 1 })).status
    ).toBe(404)
  })

  test("refuses a period that ends before it starts", async () => {
    expect((await send("GET", "/controlling/revenue?from=2026-02-01&to=2026-01-01")).status).toBe(422)
  })
})

describe("revenue", () => {
  test("counts an advance only once, with the final invoice", async () => {
    const advance = await issue("advance", [fee(200_00)])
    await pay(advance, 119_00)
    expect(await readRevenue()).toMatchObject({ fees: 0, received: 119_00, advances: 200_00 })
    // Court fees are passed on and no revenue.
    await issue("final", [fee(500_00), fee(80_00, false)])
    const revenue = await readRevenue()
    expect(revenue).toMatchObject({ fees: 500_00, received: 119_00, advances: 0, unit: "month" })
    expect(revenue.buckets).toEqual([{ key: today.slice(0, 7), fees: 500_00, received: 119_00 }])
    expect(revenue.byClient).toEqual([{ key: clientId, label: "Schmidt", fees: 500_00 }])
    expect(revenue.byArea).toEqual([{ key: "labor", label: "Arbeitsrecht", fees: 500_00 }])
    expect(revenue.byResponsible).toEqual([{ key: "", label: "Niemand zugeordnet", fees: 500_00 }])
  })

  test("takes a cancelled invoice back on the day it was cancelled", async () => {
    const before = addMonths(month, -1)
    const id = await issue("final", [fee(500_00)])
    await db.update(invoice).set({ issuedOn: before }).where(eq(invoice.id, id))
    await cancel(id)
    expect(await readRevenue()).toMatchObject({ fees: -500_00 })
    const both = await readRevenue(`from=${before}&to=${today}`)
    expect(both.fees).toBe(0)
    expect(both.buckets.map(({ fees }) => fees)).toEqual([500_00, -500_00])
  })

  test("ignores drafts, cancelled advances and reversed payments", async () => {
    await cancel(await issue("advance", [fee(200_00)]))
    await create("/billing/invoices", { caseId, kind: "final" })
    const advance = await issue("advance", [fee(100_00)])
    await pay(advance, 50_00)
    const [payment] = await db.select().from(invoicePayment)
    await send("POST", `/billing/invoices/${advance}/payments/${payment.id}/reverse`)
    expect(await readRevenue()).toMatchObject({ fees: 0, received: 0, advances: 100_00 })
  })

  test("compares with the year before", async () => {
    const id = await issue("interim", [fee(100_00)])
    expect((await readRevenue()).previousFees).toBe(0)
    await db.update(invoice).set({ issuedOn: addMonths(month, -12) }).where(eq(invoice.id, id))
    expect(await readRevenue()).toMatchObject({ fees: 0, previousFees: 100_00 })
    const all = await readRevenue(`from=2000-01-01&to=${today}`)
    expect(all).toMatchObject({ fees: 100_00, previousFees: null })
    expect(all.buckets[0].key).toBe(addMonths(month, -12).slice(0, 7))
  })
})

describe("utilization", () => {
  test("measures recorded time against the working time", async () => {
    await setCapacity("julia@advoc8.test", 40 * 60, 80_00)
    await addTime({ performedOn: month })
    await addTime({ minutes: 30, billable: false })
    expect(await readPeople()).toEqual([
      {
        userId: await userIdOf("julia@advoc8.test"),
        name: "Julia Meyer",
        position: "lawyer",
        weeklyMinutes: 2400,
        hourlyCost: 80_00,
        minutes: 90,
        billableMinutes: 60,
        targetMinutes: countWorkdays({ from: month, to: today }) * 480,
      },
    ])
  })

  test("does not count days before someone joined", async () => {
    await setCapacity("julia@advoc8.test", 40 * 60, null)
    expect((await readPeople())[0].targetMinutes).toBe(countWorkdays({ from: today, to: today }) * 480)
    await db.update(member).set({ createdAt: new Date("2020-01-01") })
    expect((await readPeople())[0].targetMinutes).toBe(countWorkdays({ from: month, to: today }) * 480)
  })

  test("keeps the time and cost of people who have left", async () => {
    const trainee = await joinTeam()
    const id = await userIdOf("lukas@advoc8.test")
    await setCapacity("lukas@advoc8.test", 600, 30_00)
    await addTime({}, trainee)
    const [{ id: memberId }] = await db.select().from(member).where(eq(member.userId, id))
    expect((await send("DELETE", `/team/members/${memberId}`)).status).toBe(200)
    expect((await readPeople()).find(({ userId }) => userId === id)).toMatchObject({
      name: "Lukas Weber",
      position: null,
      minutes: 60,
      targetMinutes: null,
    })
    expect((await readCases())[0].cost).toBe(30_00)
    expect((await setCapacity("lukas@advoc8.test", 600, 1)).status).toBe(404)
  })
})

describe("open invoices", () => {
  test("are grouped by age, without settled and paid ones", async () => {
    const late = await issue("interim", [fee(100_00)])
    await pay(late, 19_00)
    await db.update(invoice).set({ dueOn: addDays(today, -31) }).where(eq(invoice.id, late))
    await issue("interim", [fee(200_00)])
    await pay(await issue("interim", [fee(10_00)]), 11_90)
    await pay(await issue("interim", [fee(10_00)]), 20_00)
    const answer = await read<Receivables>("receivables")
    expect(answer).toMatchObject({ open: 338_00, overdue: 100_00, credit: 8_10 })
    expect(answer.byAge.map(({ group, open, count }) => [group, open, count])).toEqual([
      ["current", 238_00, 1],
      ["days30", 0, 0],
      ["days60", 100_00, 1],
      ["days90", 0, 0],
      ["older", 0, 0],
    ])
    expect(answer.invoices.map(({ id, daysOverdue }) => [id, daysOverdue])[0]).toEqual([late, 31])
  })
})

describe("cases", () => {
  test("set fees against time and its cost", async () => {
    await addTime({ minutes: 61 })
    await addTime({ minutes: 30, billable: false })
    // 61 minutes are billed as 66.
    expect(await readCases()).toEqual([
      {
        caseId,
        reference: expect.any(String),
        title: "Schmidt ./. Nordbau",
        clientId,
        clientName: "Schmidt",
        minutes: 91,
        billableMinutes: 61,
        fees: 0,
        cost: null,
        unbilled: 330_00,
        advances: 0,
      },
    ])
    await setCapacity("julia@advoc8.test", null, 60_00)
    const draft = await create("/billing/invoices", { caseId, kind: "interim" })
    expect((await readCases())[0]).toMatchObject({ cost: 91_00, unbilled: 330_00 })
    await send("DELETE", `/billing/invoices/${draft}`)
    await issue("final", [])
    expect((await readCases())[0]).toMatchObject({ fees: 330_00, cost: 91_00, unbilled: 0 })
  })

  test("without anything to show are left out", async () => {
    await addCase()
    expect(await readCases()).toEqual([])
    await issue("advance", [fee(100_00)])
    expect(await readCases()).toHaveLength(1)
    expect((await readCases())[0]).toMatchObject({ advances: 100_00, cost: 0, minutes: 0 })
  })
})

test("time without a case counts for people, and is named next to the cases", async () => {
  await addTime({ minutes: 20 })
  await addTime({ caseId: undefined, clientId, minutes: 40 })
  expect((await readCases()).map(({ minutes }) => minutes)).toEqual([20])
  expect(await read<{ unassignedMinutes: number }>("cases")).toMatchObject({ unassignedMinutes: 40 })
  expect((await readPeople())[0].minutes).toBe(60)
  const { byActivity } = await read<Statistics>("statistics")
  expect(byActivity.reduce((all, { minutes }) => all + minutes, 0)).toBe(60)
})

test("statistics count cases, activities and days until payment", async () => {
  await addCase()
  await db
    .update(legalCase)
    .set({ status: "closed", openedOn: addDays(today, -10), closedOn: today })
    .where(eq(legalCase.id, caseId))
  await addTime({ minutes: 20, activity: "call" })
  await addTime()
  const id = await issue("interim", [fee(0)])
  await db.update(invoice).set({ issuedOn: addDays(today, -6) }).where(eq(invoice.id, id))
  await pay(id, 100_00)
  expect(await read<Statistics>("statistics")).toMatchObject({ paidInvoices: 0, averagePaymentDays: null })
  const { due } = (await (await send("GET", `/billing/invoices/${id}`)).json()) as InvoiceDetail
  await pay(id, due - 100_00)
  expect(await read<Statistics>("statistics", `from=${addDays(today, -20)}&to=${today}`)).toEqual({
    newClients: 0,
    openedCases: 2,
    closedCases: 1,
    openCases: 1,
    averageCaseDays: 10,
    averagePaymentDays: 6,
    paidInvoices: 1,
    byArea: [{ area: "labor", opened: 2 }],
    byActivity: [
      { activity: "drafting", minutes: 60 },
      { activity: "call", minutes: 20 },
    ],
  })
})

test("the report holds all figures", async () => {
  await addTime()
  await issue("final", [])
  const response = await send("GET", `/controlling/report?${range}`)
  expect(response.status).toBe(200)
  const pages = await readPdf(new Uint8Array(await response.arrayBuffer()))
  const text = pages.join(" ").replaceAll(" ", " ")
  for (const part of ["Kanzlei Westend", "300,00 €", "357,00 €", "Julia Meyer", "Arbeitsrecht", "Seite 1 von"]) {
    expect(text).toContain(part)
  }
})
