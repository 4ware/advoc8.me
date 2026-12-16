import { expect, test, type Page } from "@playwright/test"
import { emptyClient } from "@/features/clients/types/client"
import { getDb } from "@/lib/db"
import { deadlineSuggestion, documentAnalysis } from "@/lib/db/schema"
import { createAccount, deleteAccount, signUp, verificationLink } from "@/tests/e2e-auth"
import { deleteFiles } from "@/tests/e2e-files"

const owner = createAccount()
test.afterAll(async () => {
  await deleteFiles(owner.email)
  await deleteAccount(owner)
})

const letter =
  "Binnen zwei Wochen nach Zustellung ist die Verteidigungsbereitschaft anzuzeigen."

/** Stands in for the AI: nothing in this test reaches the real service. */
async function fakeAi(page: Page) {
  await page.route("**/api/ai/settings", async (route) => {
    if (route.request().method() !== "GET") return route.continue()
    const response = await route.fetch()
    const settings = await response.json()
    // Also without a key on the server.
    await route.fulfill({
      response,
      json: { ...settings, isConfigured: true, isActive: settings.enabled },
    })
  })
  await page.route("**/api/ai/documents/*/analyze", async (route) => {
    const documentId = new URL(route.request().url()).pathname.split("/").at(-2)!
    await getDb().insert(documentAnalysis).values({
      documentId,
      version: 1,
      title: "Verfügung des Landgerichts",
      category: "court",
      summary: "Das Landgericht ordnet das schriftliche Vorverfahren an.",
      keyPoints: ["Streitwert 4.800 Euro"],
      isPartial: false,
      model: "test-model",
      createdBy: owner.name,
    })
    await getDb().insert(deadlineSuggestion).values({
      documentId,
      version: 1,
      position: 0,
      kind: "deadline",
      title: "Verteidigung anzeigen",
      deadlineType: "statutory",
      legalBasis: "§ 276 Abs. 1 ZPO",
      amount: 2,
      unit: "weeks",
      quote: letter,
      isQuoteFound: true,
    })
    await route.fulfill({ json: { ok: true } })
  })
  await page.route("**/api/ai/draft", (route) =>
    route.fulfill({ json: { content: "Sehr geehrte Damen und Herren,\n\nwir zeigen die Verteidigung an." } })
  )
}

test("sorts a letter, suggests its deadline and helps to answer", async ({ page }) => {
  test.setTimeout(90_000)
  await fakeAi(page)
  await signUp(page, owner)
  await page.goto(await verificationLink(owner.email))
  await expect(page).toHaveURL("/dashboard")

  await page.getByRole("link", { name: "Automatisierung" }).click()
  await page.getByRole("button", { name: "Gerichtspost prüfen" }).click()
  await page.getByRole("dialog").getByRole("button", { name: "Workflow speichern" }).click()
  await expect(page.getByText("Noch nicht gelaufen")).toBeVisible()
  await page.getByLabel("KI für die Kanzlei einschalten").click()
  await page.getByLabel("Die Voraussetzungen sind erfüllt").click()
  await page.getByLabel("Dokumente automatisch auswerten").click()
  await page.getByRole("button", { name: "Einstellungen speichern" }).click()
  await expect(page.getByText("Die Einstellungen sind gespeichert.")).toBeVisible()

  const headers = { origin: process.env.BETTER_AUTH_URL! }
  const created = await page.request.post("/api/clients", {
    headers,
    data: { ...emptyClient, lastName: "Schmidt", opponents: [] },
  })
  const { id: clientId } = await created.json()
  const uploaded = await page.request.post("/api/documents", {
    headers,
    multipart: {
      title: "Scan",
      category: "other",
      clientId,
      caseId: "",
      file: { name: "Scan.txt", mimeType: "text/plain", buffer: Buffer.from(letter) },
    },
  })
  const { id: documentId } = await uploaded.json()

  // Reading the text starts the evaluation by itself.
  await page.goto(`/documents/${documentId}`)
  await page.getByRole("button", { name: "Text jetzt lesen" }).click()
  await expect(page.getByText(/ordnet das schriftliche Vorverfahren an/)).toBeVisible()
  await page.getByRole("button", { name: "Text anzeigen" }).click()
  await expect(page.getByRole("region", { name: "Erkannter Text des Dokuments" })).toHaveText(letter)

  // The category is a suggestion; taking it over starts the workflow.
  await page.getByRole("button", { name: "Art „Gericht und Behörde“ übernehmen" }).click()
  await expect(page.getByRole("button", { name: /^Art .* übernehmen/ })).toBeHidden()
  await page.goto("/tasks")
  await expect(page.getByText("Gerichtspost auf Fristen prüfen").first()).toBeVisible()

  // The deadline waits on the dashboard until someone has completed it.
  await page.goto("/dashboard")
  const waiting = page.getByRole("region", { name: "Fristvorschläge zur Prüfung" })
  await expect(waiting.getByText(/Beginn unbekannt/)).toBeVisible()
  await waiting.getByRole("link", { name: /prüfen und eintragen/ }).click()
  await page.getByLabel("Zustellung oder Ereignis am").fill("2027-01-04")
  await page.getByRole("button", { name: "Frist berechnen" }).click()
  await expect(page.getByLabel("Fristende")).toHaveValue("2027-01-18")
  await page.getByRole("button", { name: "Eintrag anlegen" }).click()
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Verteidigung anzeigen.")
  await page.goto("/dashboard")
  await expect(page.getByRole("region", { name: "Zuletzt bearbeitete Akten" })).toBeVisible()
  await expect(waiting).toHaveCount(0)

  await page.goto(`/documents/${documentId}`)
  await expect(page.getByText(`Übernommen von ${owner.name}.`)).toBeVisible()
  await page.getByRole("link", { name: "Antwort schreiben" }).click()
  await page.getByLabel("Was soll geschrieben werden?").fill("Verteidigung anzeigen")
  await page.getByRole("button", { name: "Entwurf schreiben" }).click()
  await expect(page.getByLabel("Inhalt des Dokuments")).toHaveValue(/wir zeigen die Verteidigung an/)
  await page.getByRole("button", { name: "Dokument erstellen" }).click()
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Antwort auf Scan.")
})

test("needs a login", async ({ page }) => {
  await page.goto("/automation")
  await expect(page).toHaveURL(/\/login/)
})
