import { readFile } from "node:fs/promises"
import { expect, test } from "@playwright/test"
import { createAccount, deleteAccount, signUp, verificationLink } from "@/tests/e2e-auth"

const owner = createAccount()
test.afterAll(() => deleteAccount(owner))

test("shows recorded time as utilization, effort and cost", async ({ page }) => {
  test.setTimeout(120_000)
  const dialog = page.getByRole("dialog")
  const heading = page.getByRole("heading", { level: 1 })
  await signUp(page, owner)
  await page.goto(await verificationLink(owner.email))

  await page.goto("/clients/new")
  await page.getByLabel("Vorname").fill("Anna")
  await page.getByLabel("Nachname").fill("Schmidt")
  await page.getByRole("button", { name: "Mandant anlegen" }).click()
  await expect(heading).toHaveText("Anna Schmidt.")
  await page.goto("/cases/new")
  await page.getByLabel("Mandant", { exact: true }).fill("Schmidt")
  await page.getByRole("button", { name: /Anna Schmidt/ }).click()
  await page.getByLabel("Bezeichnung").fill("Schmidt ./. Nordbau")
  await page.getByRole("button", { name: "Akte anlegen" }).click()
  await expect(heading).toHaveText("Schmidt ./. Nordbau.")
  await page.getByRole("link", { name: "Zeiten und Abrechnung" }).click()
  await page.getByRole("button", { name: "Zeit erfassen" }).click()
  await dialog.getByLabel(/^Beschreibung/).fill("Klageschrift entworfen")
  await dialog.getByLabel("Dauer (Std.)").fill("2:00")
  await dialog.getByRole("button", { name: "Zeit speichern" }).click()
  await expect(dialog).toBeHidden()

  // From the sidebar; nothing is billed yet.
  await page.getByRole("link", { name: "Controlling" }).click()
  await expect(heading).toHaveText("Controlling.")
  await expect(page.getByText(/keine Zwischen- oder Schlussrechnungen/).first()).toBeVisible()

  await page.getByRole("link", { name: "Auslastung" }).click()
  await page.getByRole("button", { name: /^Stunden und Kosten von/ }).click()
  await dialog.getByLabel("Wochenstunden").fill("40")
  await dialog.getByLabel("Interne Kosten je Stunde in €").fill("80")
  await dialog.getByRole("button", { name: "Speichern" }).click()
  await expect(dialog).toBeHidden()
  await expect(page.getByRole("table", { name: "Stunden je Person" })).toContainText("80,00")

  // The period stays when the tab changes.
  await page.getByLabel("Zeitraum").selectOption("Dieser Monat")
  await expect(page).toHaveURL(/period=month/)
  await page.getByRole("link", { name: "Rentabilität" }).click()
  await expect(page).toHaveURL(/tab=profitability&period=month/)
  await expect(page.getByRole("table", { name: "Rentabilität je Mandant" })).toContainText("-160,00")
  await page.getByRole("link", { name: "Zeitaufwand" }).click()
  await expect(page.getByRole("table", { name: "Zeitaufwand je Akte" })).toContainText("2 Std.")

  const csv = page.waitForEvent("download")
  await page.getByRole("button", { name: "CSV" }).click()
  expect(await readFile(await (await csv).path(), "utf8")).toContain("Schmidt ./. Nordbau;Anna Schmidt;2;2;0")
  const pdf = page.waitForEvent("download")
  await page.getByRole("button", { name: "Bericht als PDF" }).click()
  const file = await readFile(await (await pdf).path())
  expect(file.subarray(0, 5).toString()).toBe("%PDF-")

  await page.getByRole("link", { name: "Statistik" }).click()
  await expect(page.getByRole("list", { name: "Zeit nach Tätigkeit" })).toContainText("2 Std.")
  await page.getByRole("link", { name: "Offene Rechnungen" }).click()
  await expect(page.getByText("Keine offenen Rechnungen.")).toBeVisible()
})

test("needs a login", async ({ page }) => {
  await page.goto("/controlling")
  await expect(page).toHaveURL(/\/login/)
})
