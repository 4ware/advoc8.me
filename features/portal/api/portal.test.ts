import { beforeEach, describe, expect, test } from "bun:test"
import { eq } from "drizzle-orm"
import { Elysia } from "elysia"
import { createAuthApi } from "@/features/auth/api"
import { createAuth } from "@/features/auth/lib/auth"
import { createBillingApi } from "@/features/billing/api"
import { defaultTerms, type InvoiceDetail } from "@/features/billing/types/billing"
import { createCaseApi } from "@/features/cases/api"
import type { CaseDetail } from "@/features/cases/types/case"
import { createClientApi } from "@/features/clients/api"
import { getToday } from "@/features/clients/lib/retention"
import { emptyClient, type ClientDetail, type PortalNews } from "@/features/clients/types/client"
import { createDocumentApi } from "@/features/documents/api"
import type { DocumentDetail, DocumentItem } from "@/features/documents/types/document"
import { createIntakeApi } from "@/features/intake/api"
import type { Intake, IntakeData } from "@/features/intake/types/intake"
import { createPortalApi } from "@/features/portal/api"
import type { PortalClient } from "@/features/portal/types/portal"
import type { Database } from "@/lib/db"
import { clientAuditLog, invoice, legalCase, recordVersion } from "@/lib/db/schema"
import { createTestDb } from "@/tests/db"
import { clearSentEmails, sentEmails } from "@/tests/email"
import { NativeFile, NativeForm } from "@/tests/native-form"
import { storedFiles } from "@/tests/storage"

const baseURL = "http://localhost:3000"
const secret = "test-secret-with-at-least-32-characters"
const password = "sicheres-passwort"
const owner = "julia@advoc8.test"
const anna = "anna@advoc8.test"
const today = getToday()

let db: Database
let app: { handle: (request: Request) => Promise<Response> }
let cookie: string
let clientId: string
let annaCookie: string

beforeEach(async () => {
  clearSentEmails()
  storedFiles.clear()
  db = await createTestDb()
  const auth = createAuth({ db, secret, baseURL })
  const deps = () => ({ auth, db, secret, baseURL })
  app = new Elysia({ prefix: "/api" })
    .use(createAuthApi(() => auth))
    .use(createClientApi(deps))
    .use(createCaseApi(deps))
    .use(createDocumentApi(deps))
    .use(createBillingApi(deps))
    .use(createIntakeApi(deps))
    .use(createPortalApi(deps))
  cookie = await found(owner)
  clientId = await addClient({ notes: "Interne Notiz", phone: "069 123" })
  annaCookie = await joinPortal(clientId)
  clearSentEmails()
})

const send = (method: string, path: string, as = cookie, body?: object) => {
  const isForm = body instanceof NativeForm
  return app.handle(
    new Request(`${baseURL}/api${path}`, {
      method,
      headers: {
        origin: baseURL,
        cookie: as,
        ...(body && !isForm ? { "content-type": "application/json" } : {}),
      },
      body: isForm ? (body as unknown as BodyInit) : body && JSON.stringify(body),
    })
  )
}
const ok = async (response: Promise<Response>) => expect((await response).status).toBe(200)
const cookieOf = (response: Response) =>
  response.headers.getSetCookie().map((value) => value.split(";")[0]).join("; ")
const lastEmail = () => sentEmails[sentEmails.length - 1]
const linkInEmail = () => new URL(lastEmail().text.match(/http:\/\/localhost:3000\S+/)![0])
const codeOf = async (response: Response) => (await response.json()).code

async function found(email: string, organizationName = "Kanzlei Westend") {
  await send("POST", "/auth/sign-up/email", "", { organizationName, name: "Julia Meyer", email, password })
  return cookieOf(await app.handle(new Request(linkInEmail())))
}
async function addClient(values: object = {}, as = cookie): Promise<string> {
  const response = await send("POST", "/clients", as, {
    ...emptyClient,
    firstName: "Anna",
    lastName: "Schmidt",
    opponents: [],
    ...values,
  })
  return (await response.json()).id
}
async function joinPortal(id: string) {
  await send("POST", `/clients/${id}/portal`, cookie, { email: anna })
  const { searchParams } = linkInEmail()
  const access = { accessId: searchParams.get("id"), token: searchParams.get("token") }
  await send("POST", "/auth/sign-up/email", "", {
    email: anna,
    name: "Anna Schmidt",
    password,
    portalAccessId: access.accessId,
    portalToken: access.token,
  })
  const joined = cookieOf(await send("POST", "/auth/sign-in/email", "", { email: anna, password }))
  await ok(send("POST", "/portal/accept", joined, access))
  return joined
}
async function addCase(values: object = {}, as = cookie): Promise<string> {
  const response = await send("POST", "/cases", as, {
    clientId,
    title: "Kündigungsschutz",
    area: "labor",
    description: "Interner Sachverhalt",
    responsibleUserId: "",
    openedOn: today,
    opponents: ["Nordbau GmbH"],
    ...values,
  })
  return (await response.json()).id
}
const release = (id: string, more: object = {}) =>
  send("PUT", `/cases/${id}/portal`, cookie, {
    visible: true,
    note: "Die Klage ist eingereicht.",
    notify: false,
    ...more,
  })
const readPortal = async (): Promise<PortalClient> =>
  (await (await send("GET", "/portal", annaCookie)).json())[0]
const readClient = async (): Promise<ClientDetail> =>
  (await send("GET", `/clients/${clientId}`)).json()
const readNews = async (as = cookie): Promise<PortalNews> =>
  (await send("GET", "/clients/portal-news", as)).json()
const upload = (
  { caseId = "", content = "Geheimer Inhalt", name = "Bescheid.txt" } = {},
  as = annaCookie,
  id = clientId
) => {
  const form = new NativeForm()
  form.append("title", "Bescheid")
  form.append("caseId", caseId)
  form.append("file", new NativeFile([content], name) as unknown as Blob, name)
  return send("POST", `/portal/${id}/documents`, as, form)
}
const actions = async () =>
  (await db.select().from(clientAuditLog).where(eq(clientAuditLog.clientId, clientId))).map(
    ({ action, userName }) => `${action}: ${userName}`
  )

describe("case status", () => {
  test("shows released cases with the note, and nothing internal", async () => {
    const id = await addCase()
    expect((await readPortal()).cases).toEqual([])

    await ok(release(id, { notify: true }))
    expect(lastEmail()).toMatchObject({ to: [anna], subject: "Neuer Stand von Kanzlei Westend" })
    expect(JSON.stringify(lastEmail())).not.toMatch(/Klage|Kündigung/)
    const portal = await readPortal()
    expect(portal.cases).toMatchObject([
      { title: "Kündigungsschutz", status: "open", note: "Die Klage ist eingereicht." },
    ])
    expect(JSON.stringify(portal)).not.toMatch(/Interne|Nordbau/)

    await ok(release(id, { visible: false }))
    expect((await readPortal()).cases).toEqual([])
    expect(sentEmails).toHaveLength(1)
  })

  test("keeps the date of an unchanged note, the history and a version", async () => {
    const id = await addCase()
    await release(id)
    const read = async (): Promise<CaseDetail> => (await send("GET", `/cases/${id}`)).json()
    const { noteAt } = (await read()).portal
    await release(id, { visible: false })
    const detail = await read()
    expect(detail.portal).toEqual({ visible: false, note: "Die Klage ist eingereicht.", noteAt })
    expect(detail.log.filter(({ action }) => action === "portal-changed")).toHaveLength(2)
    const versions = await db.select().from(recordVersion).where(eq(recordVersion.entityId, id))
    expect(versions.map(({ after }) => after?.portal)).toContain(
      "Sichtbar: Die Klage ist eingereicht."
    )
  })

  test("can't be changed by others", async () => {
    const id = await addCase()
    const stranger = await found("fremd@advoc8.test", "Kanzlei Nord")
    const body = { visible: true, note: "", notify: false }
    expect((await send("PUT", `/cases/${id}/portal`, stranger, body)).status).toBe(404)
    expect((await send("PUT", `/cases/${id}/portal`, annaCookie, body)).status).toBe(403)
  })
})

describe("messages", () => {
  const write = (as: "anna" | "julia", subject: string) =>
    as === "anna"
      ? send("POST", `/portal/${clientId}/messages`, annaCookie, { subject, content: "Text" })
      : send("POST", `/clients/${clientId}/communications`, cookie, {
          channel: "portal",
          direction: "outbound",
          occurredOn: today,
          contactId: "",
          subject,
          content: "Text",
          visibleToClient: true,
        })

  test("are new until the other side has read them", async () => {
    await write("julia", "Termin")
    await write("anna", "Frage")
    const [question, date] = (await readPortal()).communications
    expect([question.isUnread, date.isUnread]).toEqual([false, true])

    // Own messages can't be marked as read for the Kanzlei.
    await ok(send("POST", `/portal/${clientId}/messages/read`, annaCookie, { ids: [question.id, date.id] }))
    expect((await readPortal()).communications.some(({ isUnread }) => isUnread)).toBe(false)
    const [inbound, outbound] = (await readClient()).communications
    expect(inbound.readAt).toBeNull()
    expect(outbound.readAt).toBeNumber()

    expect(await readNews()).toMatchObject([{ clientId, messages: 1, documents: 0, hasIntake: false }])
    const path = `/clients/${clientId}/communications`
    await ok(send("POST", `${path}/${inbound.id}/read`))
    expect(await readNews()).toEqual([])
    expect((await send("POST", `${path}/${outbound.id}/read`)).status).toBe(404)
  })

  test("stay within their client and Kanzlei", async () => {
    await write("anna", "Frage")
    const [{ id }] = (await readClient()).communications
    const stranger = await found("fremd@advoc8.test", "Kanzlei Nord")
    expect((await send("POST", `/clients/${clientId}/communications/${id}/read`, stranger)).status).toBe(404)
    expect(await readNews(stranger)).toEqual([])
    const other = await addClient()
    expect((await send("POST", `/portal/${other}/messages/read`, annaCookie, { ids: [id] })).status).toBe(404)
  })
})

describe("uploads", () => {
  test("become documents that both sides can open", async () => {
    const caseId = await addCase()
    await release(caseId)
    const response = await upload({ caseId })
    expect(response.status).toBe(200)
    const { id } = await response.json()

    expect(lastEmail()).toMatchObject({ to: [owner], subject: "Neue Unterlagen von Anna Schmidt" })
    expect(JSON.stringify(lastEmail())).not.toContain("Bescheid")
    expect((await readPortal()).documents).toMatchObject([{ id, title: "Bescheid", fromClient: true }])
    const file = await send("GET", `/portal/${clientId}/documents/${id}/file`, annaCookie)
    expect(await file.text()).toBe("Geheimer Inhalt")

    const list = async (): Promise<DocumentItem[]> =>
      (await (await send("GET", `/documents?caseId=${caseId}`)).json()).documents
    expect(await list()).toMatchObject([{ id, fromClient: true, isNew: true, updatedBy: "Anna Schmidt" }])
    expect(await readNews()).toMatchObject([{ clientId, documents: 1 }])
    const detail: DocumentDetail = await (await send("GET", `/documents/${id}`)).json()
    expect(detail).toMatchObject({ fromClient: true, sharedVersion: 1, caseId })
    expect((await list())[0].isNew).toBe(false)
    expect(await readNews()).toEqual([])

    expect(await actions()).toContain("document-added: Anna Schmidt")
    const versions = await db.select().from(recordVersion).where(eq(recordVersion.entityId, id))
    expect(versions).toMatchObject([{ action: "created", userName: "Anna Schmidt", clientId }])
  })

  test("are hidden from a client the document is moved to", async () => {
    const { id } = await (await upload()).json()
    const other = await addClient({ lastName: "Koch" })
    await ok(
      send("PATCH", `/documents/${id}`, cookie, {
        title: "Bescheid",
        category: "other",
        clientId: other,
        caseId: "",
      })
    )
    expect((await readPortal()).documents).toEqual([])
    const detail = await (await send("GET", `/documents/${id}`)).json()
    expect(detail).toMatchObject({ fromClient: false, sharedVersion: null })
  })

  test("are refused for other clients, unreleased or closed cases and wrong files", async () => {
    const other = await addClient()
    expect((await upload({}, annaCookie, other)).status).toBe(404)
    expect((await upload({}, "")).status).toBe(401)
    // The Kanzlei has its own way to upload.
    expect((await upload({}, cookie)).status).toBe(404)

    const caseId = await addCase()
    expect(await codeOf(await upload({ caseId }))).toBe("INVALID_REFERENCE")
    await release(caseId)
    await ok(send("POST", `/cases/${caseId}/status`, cookie, { status: "closed", note: "" }))
    expect(await codeOf(await upload({ caseId }))).toBe("INVALID_REFERENCE")
    expect(await codeOf(await upload({ content: "<script>", name: "seite.html" }))).toBe("UNSUPPORTED_FILE")
    expect(storedFiles.size).toBe(0)
  })
})

describe("invoices", () => {
  async function issue(caseId: string, kind = "interim") {
    const { id } = await (await send("POST", "/billing/invoices", cookie, { caseId, kind })).json()
    const read = async (): Promise<InvoiceDetail> =>
      (await send("GET", `/billing/invoices/${id}`)).json()
    await send("PUT", `/billing/invoices/${id}`, cookie, {
      items: [{ type: "custom", label: "Honorar", amount: 100_00, taxable: true }],
      entryIds: [],
      serviceFrom: today,
      serviceTo: today,
      introduction: "",
    })
    const { due } = await read()
    await ok(send("POST", `/billing/invoices/${id}/issue`, cookie, { expectedDue: due }))
    return read()
  }
  const share = (documentId: string | null) =>
    ok(send("POST", `/documents/${documentId}/share`, cookie, { version: 1, notify: true }))

  let caseId: string
  beforeEach(async () => {
    const contact = { street: "Parkweg 3", postalCode: "60323", city: "Frankfurt am Main" }
    await send("PATCH", `/clients/${clientId}`, cookie, { ...(await readClient()).data, ...contact })
    await ok(
      send("PUT", "/billing/settings", cookie, {
        ...contact,
        taxNumber: "DE123456789",
        vatMode: "standard",
        accountHolder: "",
        iban: "DE89 3704 0044 0532 0130 00",
        bankName: "",
        paymentDays: 14,
      })
    )
    caseId = await addCase()
    await ok(
      send("PUT", `/billing/terms/${caseId}`, cookie, {
        terms: { ...defaultTerms, model: "hourly", hourlyRate: 300_00 },
        applyRate: false,
      })
    )
  })

  test("appear once shared, with what is still open", async () => {
    await send("POST", "/billing/invoices", cookie, { caseId, kind: "interim" })
    const { documentId, id, number } = await issue(caseId)
    expect((await readPortal()).invoices).toEqual([])

    await share(documentId)
    expect(lastEmail()).toMatchObject({ to: [anna], subject: "Neue Rechnung von Kanzlei Westend" })
    const portal = await readPortal()
    expect(portal.invoices).toMatchObject([
      { id, number: number!, state: "open", due: 119_00, received: 0, open: 119_00 },
    ])
    expect(portal.documents).toEqual([])
    const path = `/portal/${clientId}/documents/${documentId}/file`
    expect((await send("GET", path, annaCookie)).status).toBe(200)

    await db.update(invoice).set({ dueOn: "2020-01-01" }).where(eq(invoice.id, id))
    expect((await readPortal()).invoices[0].state).toBe("overdue")
    const pay = (amount: number) =>
      ok(send("POST", `/billing/invoices/${id}/payments`, cookie, { kind: "received", amount, paidOn: today, note: "Intern" }))
    await pay(19_00)
    expect((await readPortal()).invoices[0]).toMatchObject({ received: 19_00, open: 100_00 })
    await pay(100_00)
    expect((await readPortal()).invoices[0]).toMatchObject({ state: "paid", open: 0 })
    expect(JSON.stringify(await readPortal())).not.toContain("Intern")
  })

  test("say when they were cancelled or settled", async () => {
    const cancelled = await issue(caseId)
    await share(cancelled.documentId)
    await ok(send("POST", `/billing/invoices/${cancelled.id}/cancel`, cookie, { reason: "Fehler" }))
    const advance = await issue(caseId, "advance")
    await share(advance.documentId)
    await issue(caseId, "final")
    const states = (await readPortal()).invoices.map(({ kind, state, open }) => [kind, state, open])
    // The cancellation and the final invoice are not shared yet.
    expect(states).toEqual([
      ["advance", "settled", 0],
      ["interim", "cancelled", 0],
    ])
  })
})

describe("intake", () => {
  const answers: IntakeData = {
    type: "person",
    salutation: "Frau",
    firstName: "Anna",
    lastName: "Schmidt-Lang",
    companyName: "",
    birthDate: "1985-04-12",
    registerNumber: "",
    taxId: "",
    email: anna,
    phone: "069 999",
    street: "Parkweg 3",
    postalCode: "60323",
    city: "Frankfurt am Main",
    country: "Deutschland",
    area: "labor",
    subject: "Kündigung",
    description: "Mir wurde gekündigt.",
    opponents: "Nordbau GmbH\n\nMax Bauer",
    deadlines: "Kündigung kam am 1. Dezember",
    insurance: "ARAG 123",
    emailConsent: true,
  }
  const request = (id = clientId, as = cookie) =>
    send("POST", `/intake/${id}`, as, { note: "Bitte mit Datum" })
  const submit = (values: object = {}, as = annaCookie) =>
    send("POST", `/portal/${clientId}/intake`, as, { ...answers, ...values })
  const accept = (withCase: boolean) =>
    send("POST", `/intake/${clientId}/accept`, cookie, { withCase })
  const list = async (): Promise<Intake[]> => (await send("GET", `/intake/${clientId}`)).json()

  test("goes from the request into client, case and conflict check", async () => {
    await addClient({ type: "company", companyName: "Nordbau GmbH", lastName: "" })
    await ok(request())
    expect(lastEmail()).toMatchObject({ to: [anna], subject: "Bitte um Angaben von Kanzlei Westend" })
    expect(linkInEmail().searchParams.get("tab")).toBe("intake")
    const { intake } = await readPortal()
    expect(intake).toMatchObject({
      status: "requested",
      note: "Bitte mit Datum",
      data: { lastName: "Schmidt", phone: "069 123", subject: "" },
    })
    expect(JSON.stringify(intake)).not.toContain("Interne Notiz")

    await ok(submit())
    expect(lastEmail()).toMatchObject({ to: [owner], subject: "Mandatsaufnahme von Anna Schmidt" })
    expect(JSON.stringify(lastEmail())).not.toMatch(/gekündigt|Nordbau/)
    expect(await readNews()).toMatchObject([{ clientId, hasIntake: true }])

    const { caseId } = await (await accept(true)).json()
    const detail = await readClient()
    expect(detail).toMatchObject({
      name: "Anna Schmidt-Lang",
      status: "prospect",
      conflictStatus: "review",
      data: { phone: "069 999", notes: "Interne Notiz", emailConsentOn: today },
    })
    const created: CaseDetail = await (await send("GET", `/cases/${caseId}`)).json()
    expect(created).toMatchObject({
      data: { title: "Kündigung", area: "labor" },
      portal: { visible: false },
    })
    expect(created.data.description).toContain("ungeprüft): Kündigung kam am 1. Dezember")
    expect(created.parties.map(({ name }) => name).sort()).toEqual(["Max Bauer", "Nordbau GmbH"])
    expect((await readPortal()).intake).toBeNull()
    expect(await readNews()).toEqual([])
    expect(await list()).toMatchObject([{ status: "accepted", acceptedBy: "Julia Meyer" }])
    expect(await actions()).toEqual(
      expect.arrayContaining([
        "intake-requested: Julia Meyer",
        "intake-submitted: Anna Schmidt",
        "intake-accepted: Julia Meyer",
      ])
    )
  })

  test("without a case adds new opponents to the client", async () => {
    await send("POST", `/clients/${clientId}/opponents`, cookie, { name: "Max Bauer", note: "" })
    await request()
    await submit({ emailConsent: false })
    expect(await (await accept(false)).json()).toEqual({ caseId: null })
    const detail = await readClient()
    expect(detail.opponents.map(({ name }) => name)).toEqual(["Max Bauer", "Nordbau GmbH"])
    expect(detail.data.emailConsentOn).toBe("")
    expect(await db.$count(legalCase)).toBe(0)
  })

  test("can be returned, corrected and withdrawn", async () => {
    await request()
    expect(await codeOf(await request())).toBe("INVALID_STATUS")
    await submit()
    // Nothing changes while the Kanzlei checks it.
    expect(await codeOf(await submit())).toBe("INVALID_STATUS")
    expect((await send("DELETE", `/intake/${clientId}`)).status).toBe(409)

    await ok(send("POST", `/intake/${clientId}/return`, cookie, { note: "Geburtsdatum fehlt" }))
    expect((await readPortal()).intake).toMatchObject({
      status: "requested",
      note: "Geburtsdatum fehlt",
      data: { subject: "Kündigung" },
    })
    expect((await accept(true)).status).toBe(409)
    await ok(send("DELETE", `/intake/${clientId}`))
    expect((await readPortal()).intake).toBeNull()
    expect((await submit()).status).toBe(409)
  })

  test("needs valid answers, portal access and the own Kanzlei", async () => {
    const other = await addClient({ lastName: "Koch" })
    expect(await codeOf(await request(other))).toBe("NO_PORTAL_ACCESS")
    await request()
    for (const invalid of [{ subject: "" }, { lastName: "" }, { email: "x" }, { opponents: "x".repeat(201) }]) {
      expect((await submit(invalid)).status).toBe(422)
    }
    const stranger = await found("fremd@advoc8.test", "Kanzlei Nord")
    expect((await submit({}, stranger)).status).toBe(404)
    for (const [method, path, body] of [
      ["GET", "", undefined],
      ["POST", "", { note: "" }],
      ["POST", "/return", { note: "x" }],
      ["POST", "/accept", { withCase: true }],
      ["DELETE", "", undefined],
    ] as const) {
      expect((await send(method, `/intake/${clientId}${path}`, stranger, body)).status).toBe(404)
      expect((await send(method, `/intake/${clientId}${path}`, annaCookie, body)).status).toBe(403)
      expect((await send(method, `/intake/${clientId}${path}`, "", body)).status).toBe(401)
    }
  })

  test("appears in both exports, other people's names only in the client's own", async () => {
    await request()
    await submit()
    await release(await addCase({ opponents: [] }))
    const staff = JSON.stringify(await (await send("POST", `/clients/${clientId}/export`)).json())
    expect(staff).toContain("Mir wurde gekündigt.")
    expect(staff).not.toContain("Nordbau")
    const own = JSON.stringify(
      await (await send("POST", `/portal/${clientId}/export`, annaCookie)).json()
    )
    expect(own).toContain("Nordbau GmbH")
    expect(own).toContain("Die Klage ist eingereicht.")
    expect(own).not.toContain("Interne")
  })
})
