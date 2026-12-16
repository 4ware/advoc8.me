import { expect, test } from "@playwright/test"
import { createAccount, deleteAccount, signUp, verificationLink } from "@/tests/e2e-auth"

const owner = createAccount()
test.afterAll(() => deleteAccount(owner))

test("records time for a client and assigns it to a case later", async ({ page }) => {
  test.setTimeout(120_000)
  const dialog = page.getByRole("dialog")
  const heading = page.getByRole("heading", { level: 1 })
  const times = page.getByRole("list", { name: "Zeiten" })
  await signUp(page, owner)
  await page.goto(await verificationLink(owner.email))
  await page.goto("/clients/new")
  await page.getByLabel("Vorname").fill("Anna")
  await page.getByLabel("Nachname").fill("Schmidt")
  await page.getByRole("button", { name: "Mandant anlegen" }).click()
  await expect(heading).toHaveText("Anna Schmidt.")

  // Before there is any case.
  await page.getByRole("link", { name: "Zeiten", exact: true }).last().click()
  await expect(page).toHaveURL(/tab=times$/)
  const clientUrl = page.url()
  await page.getByRole("button", { name: "Zeit erfassen" }).click()
  await dialog.getByLabel(/^Beschreibung/).fill("Erstgespräch")
  await dialog.getByLabel("Dauer (Std.)").fill("0:30")
  await dialog.getByRole("button", { name: "Zeit speichern" }).click()
  await expect(dialog).toBeHidden()
  await expect(times).toContainText("Ohne Akte")

  await page.goto("/cases/new")
  await page.getByLabel("Mandant", { exact: true }).fill("Schmidt")
  await page.getByRole("button", { name: /Anna Schmidt/ }).click()
  await page.getByLabel("Bezeichnung").fill("Schmidt ./. Nordbau")
  await page.getByRole("button", { name: "Akte anlegen" }).click()
  await expect(heading).toHaveText("Schmidt ./. Nordbau.")
  await page.getByRole("link", { name: "Zeiten und Abrechnung" }).click()
  await page.getByRole("link", { name: "Ansehen und zuordnen" }).click()
  await expect(page).toHaveURL(clientUrl)

  await page.getByRole("button", { name: /bearbeiten$/ }).click()
  const option = dialog.getByRole("option", { name: /Nordbau/ })
  await dialog.getByLabel("Akte (optional)").selectOption(await option.getAttribute("value"))
  await dialog.getByRole("button", { name: "Änderungen speichern" }).click()
  await expect(dialog).toBeHidden()
  await times.getByRole("link", { name: "Schmidt ./. Nordbau" }).click()
  await expect(times).toContainText("Erstgespräch")
  await expect(page.getByRole("link", { name: "Ansehen und zuordnen" })).toBeHidden()
})
