import { expect, test } from "@playwright/test"
import { getToday } from "@/features/clients/lib/retention"
import { addDays } from "@/lib/day"
import { createAccount, deleteAccount, signUp, verificationLink } from "@/tests/e2e-auth"
import { deleteFiles } from "@/tests/e2e-files"

const owner = createAccount()
test.afterAll(async () => {
  await deleteFiles(owner.email)
  await deleteAccount(owner)
})

test("runs a case from opening to closing", async ({ page }) => {
  test.setTimeout(110_000)
  const today = getToday()
  const reference = `1/${today.slice(2, 4)}`
  await signUp(page, owner)
  await page.goto(await verificationLink(owner.email))
  await page.goto("/clients/new")
  await page.getByLabel("Vorname").fill("Anna")
  await page.getByLabel("Nachname").fill("Schmidt")
  await page.getByRole("button", { name: "Mandant anlegen" }).click()
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Anna Schmidt.")

  // A document from before the case existed.
  await page.getByRole("link", { name: "Dokumente", exact: true }).last().click()
  await page.getByRole("link", { name: "Dokument erstellen" }).click()
  await page.getByLabel("Bezeichnung").fill("Vollmacht")
  await page.getByLabel("Inhalt des Dokuments").fill("Vollmacht für Frau Schmidt")
  await page.getByRole("button", { name: "Dokument erstellen" }).click()
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Vollmacht.")

  // The case, started from the list.
  await page.getByRole("link", { name: "Akten", exact: true }).click()
  await expect(page.getByText("Noch keine Akten.")).toBeVisible()
  await page.getByRole("link", { name: "Akte anlegen" }).click()
  await page.getByLabel("Mandant", { exact: true }).fill("Schmidt")
  await page.getByRole("button", { name: /Anna Schmidt/ }).click()
  await page.getByLabel("Bezeichnung").fill("Schmidt ./. Nordbau")
  await page.getByLabel("Sachgebiet").selectOption("Arbeitsrecht")
  await page.getByLabel(/^Gegenseite/).fill("Nordbau GmbH")
  await page.getByRole("button", { name: "Akte anlegen" }).click()
  await expect(page).toHaveURL(/\/cases\/[0-9a-f-]{36}$/)
  await expect(page.getByText(`Akte ${reference}`)).toBeVisible()
  const caseUrl = page.url()

  // A follow-up from the warning.
  await page.getByRole("link", { name: "Wiedervorlage anlegen" }).click()
  await expect(page.getByLabel("Art", { exact: true })).toHaveValue("follow-up")
  await expect(page.getByLabel("Akte (optional)")).toContainText("Schmidt ./. Nordbau")
  await page.getByLabel("Bezeichnung").fill("Antwort prüfen")
  await page.getByLabel("Datum").fill(addDays(today, 7))
  await page.getByRole("button", { name: "Eintrag anlegen" }).click()
  await page.getByRole("link", { name: `Akte ${reference}` }).click()
  await expect(page.getByRole("link", { name: "Antwort prüfen" })).toBeVisible()

  // The court, the document and a note.
  const tabs = page.getByRole("navigation", { name: "Bereiche der Akte" })
  const dialog = page.getByRole("dialog")
  await tabs.getByRole("link", { name: "Beteiligte" }).click()
  await expect(page.getByText("Nordbau GmbH")).toBeVisible()
  await page.getByRole("button", { name: "Beteiligte hinzufügen" }).click()
  await dialog.getByLabel("Rolle").selectOption("Gericht")
  await dialog.getByLabel("Name").fill("Arbeitsgericht Berlin")
  await dialog.getByLabel("Deren Aktenzeichen").fill("4 Ca 17/26")
  await dialog.getByRole("button", { name: "Speichern" }).click()
  await expect(dialog).toBeHidden()
  await expect(page.getByText("Az. 4 Ca 17/26")).toBeVisible()

  await tabs.getByRole("link", { name: "Dokumente" }).click()
  await page.getByRole("button", { name: "Vorhandenes hinzufügen" }).click()
  await dialog.getByRole("button", { name: "Vollmacht in die Akte legen" }).click()
  await expect(dialog.getByText("Es gibt keine weiteren Dokumente ohne Akte.")).toBeVisible()
  await page.keyboard.press("Escape")
  await expect(page.getByRole("link", { name: "Vollmacht" })).toBeVisible()

  await tabs.getByRole("link", { name: "Notizen" }).click()
  await page.getByLabel(/^Neue Notiz/).fill("Gütetermin besprochen")
  await page.getByRole("button", { name: "Notiz speichern" }).click()
  await expect(page.getByRole("list", { name: "Aktennotizen" })).toContainText(
    "Gütetermin besprochen"
  )

  // Found by the court's file number, and on the dashboard.
  await page.goto("/cases")
  await page.getByLabel("Akten suchen").fill("4 Ca 17")
  await expect(page.getByRole("link", { name: "Schmidt ./. Nordbau" })).toBeVisible()
  await page.goto("/dashboard")
  await expect(page.getByRole("link", { name: "Schmidt ./. Nordbau" })).toBeVisible()

  // Closing waits for the follow-up.
  await page.goto(`${caseUrl}?tab=tasks`)
  await page.getByRole("button", { name: "Akte abschließen" }).click()
  await dialog.getByLabel(/^Vermerk/).fill("Vergleich geschlossen")
  await dialog.getByRole("button", { name: "Akte abschließen" }).click()
  await expect(dialog.getByText(/sind noch Fristen, Termine oder Aufgaben offen/)).toBeVisible()
  await page.keyboard.press("Escape")
  await page.getByRole("button", { name: "Antwort prüfen erledigen" }).click()
  await expect(page.getByText("Nichts offen.")).toBeVisible()
  await page.getByRole("button", { name: "Akte abschließen" }).click()
  await dialog.getByLabel(/^Vermerk/).fill("Vergleich geschlossen")
  await dialog.getByRole("button", { name: "Akte abschließen" }).click()
  await expect(page.getByText(/^Abgeschlossen am/)).toBeVisible()

  await tabs.getByRole("link", { name: "Verlauf" }).click()
  const history = page.getByRole("list", { name: "Verlauf" })
  await expect(history).toContainText("Laufend → Abgeschlossen. Vergleich geschlossen")
  await expect(history).toContainText("Wiedervorlage: Antwort prüfen")
  await expect(history).toContainText("Vollmacht")
  await expect(history).toContainText("Gericht: Arbeitsgericht Berlin")
})

test("needs a login", async ({ page }) => {
  for (const path of ["", "/new", "/x"]) {
    await page.goto(`/cases${path}`)
    await expect(page).toHaveURL(/\/login/)
  }
})
