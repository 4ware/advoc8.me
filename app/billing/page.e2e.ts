import { expect, test } from "@playwright/test"
import { getToday } from "@/features/clients/lib/retention"
import { createAccount, deleteAccount, signUp, verificationLink } from "@/tests/e2e-auth"
import { deleteFiles } from "@/tests/e2e-files"

const owner = createAccount()
test.afterAll(async () => {
  await deleteFiles(owner.email)
  await deleteAccount(owner)
})

test("bills a case from the timer to the payment", async ({ page }) => {
  test.setTimeout(150_000)
  const year = getToday().slice(0, 4)
  const dialog = page.getByRole("dialog")
  const heading = page.getByRole("heading", { level: 1 })
  await signUp(page, owner)
  await page.goto(await verificationLink(owner.email))

  // What every invoice needs.
  await page.goto("/billing")
  await page.getByRole("link", { name: "Rechnungsangaben Ihrer Kanzlei" }).click()
  await page.getByLabel("Kanzleiname").fill("Kanzlei Westend")
  await page.getByRole("button", { name: "Namen speichern" }).click()
  await expect(page.getByTitle("Kanzlei Westend")).toBeVisible()
  await page.getByLabel("Anwalt in €").fill("300")
  await page.getByRole("button", { name: "Stundensätze speichern" }).click()
  await expect(page.getByText("Die Stundensätze sind gespeichert.")).toBeVisible()
  await page.getByLabel("Straße und Hausnummer").fill("Bockenheimer Landstraße 10")
  await page.getByLabel("Postleitzahl").fill("60323")
  await page.getByLabel("Ort", { exact: true }).fill("Frankfurt am Main")
  await page.getByLabel("Steuernummer oder USt-IdNr.").fill("DE123456789")
  await page.getByLabel("IBAN").fill("DE89 3704 0044 0532 0130 00")
  await page.getByRole("button", { name: "Angaben speichern" }).click()
  await expect(page.getByText("Die Angaben sind gespeichert.")).toBeVisible()

  await page.goto("/clients/new")
  await page.getByLabel("Vorname").fill("Anna")
  await page.getByLabel("Nachname").fill("Schmidt")
  await page.getByLabel(/^Straße/).fill("Parkweg 3")
  await page.getByLabel(/^Postleitzahl|^PLZ/).fill("60323")
  await page.getByLabel("Ort", { exact: true }).fill("Frankfurt am Main")
  await page.getByRole("button", { name: "Mandant anlegen" }).click()
  await expect(heading).toHaveText("Anna Schmidt.")
  await page.getByRole("link", { name: "Stundensätze" }).click()
  await expect(page.getByLabel("Anwalt in €")).toHaveAttribute("placeholder", "Üblich: 300,00")
  await page.getByLabel("Referendar in €").fill("120")
  await page.getByRole("button", { name: "Stundensätze speichern" }).click()
  await expect(page.getByText("Die Stundensätze sind gespeichert.")).toBeVisible()
  await page.goto("/cases/new")
  await page.getByLabel("Mandant", { exact: true }).fill("Schmidt")
  await page.getByRole("button", { name: /Anna Schmidt/ }).click()
  await page.getByLabel("Bezeichnung").fill("Schmidt ./. Nordbau")
  await page.getByRole("button", { name: "Akte anlegen" }).click()
  await expect(heading).toHaveText("Schmidt ./. Nordbau.")

  // Hourly, at the client's rates, and time from the timer.
  await page.getByRole("link", { name: "Zeiten und Abrechnung" }).click()
  await expect(page).toHaveURL(/tab=billing$/)
  const caseUrl = page.url()
  await page.getByRole("button", { name: "Vergütung ändern" }).click()
  await dialog.getByLabel("Abrechnung", { exact: true }).selectOption("Stundensatz")
  await dialog.getByRole("button", { name: "Vergütung speichern" }).click()
  await expect(dialog).toBeHidden()
  await expect(page.getByText("Je angefangene 6 Minuten")).toBeVisible()
  await expect(page.getByText(/^Anwalt: 300,00/)).toBeVisible()
  await page.getByRole("button", { name: "Timer starten" }).click()
  await expect(page.getByRole("link", { name: /^Timer läuft/ })).toBeVisible()
  // It goes on without the page.
  await page.goto("/dashboard")
  await page.getByRole("link", { name: /^Timer läuft/ }).click()
  await page.getByRole("button", { name: "Zeit buchen" }).click()
  await dialog.getByLabel(/^Beschreibung/).fill("Klageschrift entworfen")
  await dialog.getByLabel("Dauer (Std.)").fill("1:02")
  await dialog.getByRole("button", { name: "Zeit speichern" }).click()
  await expect(dialog).toBeHidden()
  await expect(page.getByText("Klageschrift entworfen")).toBeVisible()
  await expect(page.getByRole("link", { name: /^Timer läuft/ })).toBeHidden()

  // An advance, partly paid.
  await page.getByRole("button", { name: "Vorschuss entwerfen" }).click()
  await page.getByRole("button", { name: "Vorschuss nach § 9 RVG bearbeiten" }).click()
  await dialog.getByLabel("Betrag in € (netto)").fill("200")
  await dialog.getByRole("button", { name: "Position ändern" }).click()
  await page.getByRole("button", { name: "Rechnung stellen" }).click()
  await dialog.getByRole("button", { name: "Verbindlich stellen" }).click()
  await expect(heading).toHaveText(`Vorschussrechnung ${year}-0001.`)
  await page.getByRole("button", { name: "Zahlung erfassen" }).click()
  await dialog.getByLabel("Betrag in €").fill("119")
  await dialog.getByRole("button", { name: "Zahlung buchen" }).click()
  await expect(page.getByText(/^Noch offen: 119,00/)).toBeVisible()

  // The final invoice: 66 minutes at 300 € plus VAT, less the payment.
  await page.goto(caseUrl)
  await page.getByRole("button", { name: "Schlussrechnung entwerfen" }).click()
  const sums = page.getByLabel("Summen")
  await expect(sums).toContainText(/392,70/)
  await expect(sums).toContainText(/273,70/)
  await page.getByRole("button", { name: "Rechnung stellen" }).click()
  await dialog.getByRole("button", { name: "Verbindlich stellen" }).click()
  await expect(heading).toHaveText(`Schlussrechnung ${year}-0002.`)

  // Saved as a PDF in the case.
  await page.getByRole("link", { name: "PDF ansehen und freigeben" }).click()
  await expect(heading).toHaveText(`Schlussrechnung ${year}-0002.`)

  // Open until it is paid.
  await page.goto("/billing")
  const invoices = page.getByRole("list", { name: "Rechnungen" })
  await expect(invoices.getByRole("listitem")).toHaveCount(1)
  await invoices.getByRole("link", { name: `Schlussrechnung ${year}-0002` }).click()
  await page.getByRole("button", { name: "Zahlung erfassen" }).click()
  await dialog.getByRole("button", { name: "Zahlung buchen" }).click()
  await expect(page.getByText("Erledigt")).toBeVisible()
  await page.goto("/billing")
  await expect(page.getByText(/^Keine offenen Posten/)).toBeVisible()

  await page.goto("/times")
  await expect(page.getByRole("link", { name: "Zur Rechnung" })).toBeVisible()
})

test("needs a login", async ({ page }) => {
  for (const path of ["/billing", "/organization", "/billing/x", "/times"]) {
    await page.goto(path)
    await expect(page).toHaveURL(/\/login/)
  }
})
