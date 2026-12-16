import { expect, test, type Page } from "@playwright/test"
import { defaultTerms } from "@/features/billing/types/billing"
import { getToday } from "@/features/clients/lib/retention"
import { emptyClient } from "@/features/clients/types/client"
import { deleteFiles } from "@/tests/e2e-files"
import {
  createAccount,
  deleteAccount,
  password,
  portalInvitationLink,
  signUp,
  verificationLink,
} from "@/tests/e2e-auth"

const owner = createAccount()
const invited = { ...createAccount(), name: "Anna Schmidt" }
test.afterAll(async () => {
  await deleteFiles(owner.email)
  await deleteAccount(owner)
  await deleteAccount(invited)
})

/** Prepares what other browser tests already cover. */
async function call(page: Page, method: string, path: string, data?: object) {
  const response = await page.request.fetch(`/api${path}`, {
    method,
    data,
    headers: { origin: process.env.BETTER_AUTH_URL! },
  })
  expect(response.status(), path).toBe(200)
  return response.json()
}

async function issueInvoice(page: Page, clientId: string, caseId: string) {
  const address = { street: "Parkweg 3", postalCode: "60323", city: "Frankfurt am Main" }
  const { data } = await call(page, "GET", `/clients/${clientId}`)
  await call(page, "PATCH", `/clients/${clientId}`, { ...data, ...address })
  await call(page, "PUT", "/billing/settings", {
    ...address,
    taxNumber: "DE123456789",
    vatMode: "standard",
    accountHolder: "",
    iban: "DE89 3704 0044 0532 0130 00",
    bankName: "",
    paymentDays: 14,
  })
  await call(page, "PUT", `/billing/terms/${caseId}`, {
    terms: { ...defaultTerms, model: "hourly", hourlyRate: 300_00 },
    applyRate: false,
  })
  const { id } = await call(page, "POST", "/billing/invoices", { caseId, kind: "interim" })
  await call(page, "PUT", `/billing/invoices/${id}`, {
    items: [{ type: "custom", label: "Honorar", amount: 100_00, taxable: true }],
    entryIds: [],
    serviceFrom: getToday(),
    serviceTo: getToday(),
    introduction: "",
  })
  const { due } = await call(page, "GET", `/billing/invoices/${id}`)
  await call(page, "POST", `/billing/invoices/${id}/issue`, { expectedDue: due })
  const { documentId } = await call(page, "GET", `/billing/invoices/${id}`)
  return `/documents/${documentId}`
}

test("takes a client from the intake to the invoice", async ({ page, browser }) => {
  test.setTimeout(110_000)
  await signUp(page, owner)
  await page.goto(await verificationLink(owner.email))
  const { id: clientId } = await call(page, "POST", "/clients", {
    ...emptyClient,
    lastName: "Schmidt",
    opponents: [],
  })

  await page.goto(`/clients/${clientId}?tab=portal`)
  await expect(page.getByText(/Laden Sie den Mandanten zuerst zum Portal ein/)).toBeVisible()
  await page.getByLabel("E-Mail-Adresse").fill(invited.email)
  await page.getByRole("button", { name: "Zum Portal einladen" }).click()
  await page.getByLabel(/Hinweis für den Mandanten/).fill("Bitte nennen Sie das Datum der Kündigung.")
  await page.getByRole("button", { name: "Mandatsaufnahme anfordern" }).click()
  await expect(page.getByText("Wartet auf den Mandanten")).toBeVisible()

  // The client answers in their own browser.
  const other = await browser.newPage()
  await other.goto(await portalInvitationLink(invited.email))
  await other.getByLabel("Ihr Name").fill(invited.name)
  await other.getByLabel("Passwort", { exact: true }).fill(password)
  await other.getByLabel("Passwort wiederholen", { exact: true }).fill(password)
  await other.getByRole("button", { name: "Zugang einrichten" }).click()
  await other.getByRole("link", { name: "Mandatsaufnahme ausfüllen" }).click()
  await expect(other.getByText("Bitte nennen Sie das Datum der Kündigung.")).toBeVisible()
  await expect(other.getByLabel("Nachname")).toHaveValue("Schmidt")
  await other.getByLabel("Worum geht es?").fill("Kündigung durch Nordbau")
  await other.getByLabel("Rechtsgebiet").selectOption("Arbeitsrecht")
  await other.getByLabel(/Was ist passiert/).fill("Mir wurde am 1. Dezember gekündigt.")
  await other.getByLabel(/Gegenseite/).fill("Nordbau GmbH")
  await other.getByLabel(/Welche Fristen/).fill("Kündigung erhalten am 1. Dezember")
  await other.getByLabel("Vorname").fill("Anna")
  await other.getByRole("button", { name: "Angaben an die Kanzlei senden" }).click()
  await expect(other.getByText(/Ihre Angaben sind bei der Kanzlei/)).toBeVisible()

  await other.getByRole("link", { name: "Dokumente hochladen" }).click()
  await other.getByRole("button", { name: "Hochladen" }).click()
  const uploads = other.getByRole("dialog")
  await uploads.locator("input[type=file]").first().setInputFiles({
    name: "Kündigungsschreiben.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("Hiermit kündigen wir das Arbeitsverhältnis."),
  })
  await uploads.getByRole("button", { name: /hochladen/i }).last().click()
  await expect(uploads).toBeHidden()
  await expect(
    other.getByRole("region", { name: "Von Ihnen" }).getByText("Kündigungsschreiben")
  ).toBeVisible()

  // The Kanzlei sees both on the dashboard and takes the answers over.
  await page.goto("/dashboard")
  const news = page.getByRole("region", { name: "Neu aus dem Mandantenportal" })
  await expect(news.getByRole("link", { name: "1 Dokument" })).toBeVisible()
  await news.getByRole("link", { name: "Mandatsaufnahme prüfen" }).click()
  await expect(page.getByText(/Der Mandant nennt Fristen/)).toBeVisible()
  await page.getByRole("button", { name: "Angaben übernehmen" }).click()
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Anna Schmidt.")
  await page.getByRole("link", { name: "Akte öffnen" }).click()
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Kündigung durch Nordbau.")
  const caseId = new URL(page.url()).pathname.split("/").pop()!

  // Nothing about the case is visible before it is released.
  await other.goto("/portal")
  await expect(other.getByText(/hier noch nichts eingetragen/)).toBeVisible()
  await page.getByLabel("Im Mandantenportal zeigen").click()
  await page.getByLabel("Was der Mandant wissen soll").fill("Die Klage ist eingereicht.")
  await page.getByRole("button", { name: "Stand speichern" }).click()
  await expect(page.getByText("Der Stand ist gespeichert.")).toBeVisible()
  await other.reload()
  await expect(other.getByText("Die Klage ist eingereicht.")).toBeVisible()
  await expect(other.getByText("Mir wurde am 1. Dezember gekündigt.")).toHaveCount(0)

  // Invoices appear once their PDF is released.
  const documentUrl = await issueInvoice(page, clientId, caseId)
  await other.goto("/portal?tab=invoices")
  await expect(other.getByText("Noch keine Rechnungen.")).toBeVisible()
  await page.goto(documentUrl)
  await page.getByRole("button", { name: "Version 1 freigeben" }).click()
  await expect(page.getByText(/Der Mandant sieht Version 1/)).toBeVisible()
  await other.reload()
  await expect(other.getByText(/zu zahlen bis/)).toBeVisible()
  const download = other.waitForEvent("download")
  await other.getByRole("button", { name: /rechnung.* herunterladen/i }).click()
  expect((await download).suggestedFilename()).toMatch(/\.pdf$/)

  // Messages are marked as new until they were read.
  await other.getByRole("link", { name: "Nachrichten" }).click()
  await other.getByLabel("Betreff").fill("Frage zur Klage")
  await other.getByLabel("Nachricht", { exact: true }).fill("Wie lange dauert es?")
  await other.getByRole("button", { name: "Nachricht senden" }).click()
  await expect(other.getByText("Ihre Nachricht ist bei der Kanzlei.")).toBeVisible()
  await page.goto(`/clients/${clientId}?tab=history`)
  await expect(page.getByText("Neu", { exact: true })).toBeVisible()
  await page.getByRole("button", { name: "Auf „Frage zur Klage“ antworten" }).click()
  await page.getByRole("dialog").getByLabel("Inhalt").fill("Etwa drei Monate.")
  await page.getByRole("dialog").getByRole("button", { name: "Nachricht senden" }).click()
  await expect(page.getByText(/vom Mandanten noch nicht gelesen/)).toBeVisible()
  await expect(page.getByText("Neu", { exact: true })).toHaveCount(0)
  await other.goto("/portal")
  await other.getByRole("link", { name: "Nachrichten (1 neu)" }).click()
  await expect(other.getByText("Etwa drei Monate.")).toBeVisible()
  await expect(other.getByRole("link", { name: "Nachrichten", exact: true })).toBeVisible()
  await page.reload()
  await expect(page.getByText(/vom Mandanten gelesen am/)).toBeVisible()
  await other.close()
})

test("needs a login", async ({ page }) => {
  await page.goto("/portal?tab=documents")
  await expect(page).toHaveURL(/\/login/)
})
