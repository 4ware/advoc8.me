import { expect, test } from "@playwright/test"
import {
  createAccount,
  deleteAccount,
  emailChangeLink,
  password,
  signUp,
  verificationLink,
} from "@/tests/e2e-auth"

const account = createAccount()
const changed = { ...account, email: account.email.replace("e2e-", "e2e-new-") }
test.afterAll(async () => {
  await deleteAccount(account)
  await deleteAccount(changed)
})

test("the profile requires a login", async ({ page }) => {
  await page.goto("/profile")
  await expect(page).toHaveURL("/login")
})

test("users edit their name, password and email address", async ({ page }) => {
  test.slow()
  await signUp(page, account)
  await page.goto(await verificationLink(account.email))
  await expect(page).toHaveURL("/dashboard")

  // Opened with the keyboard, as the menu has to work without a mouse.
  const menu = page.getByRole("button", { name: "Benutzermenü" })
  await menu.focus()
  await page.keyboard.press("Enter")
  await expect(page.getByRole("menuitem", { name: "Profil" })).toBeFocused()
  await page.keyboard.press("Enter")
  await expect(page).toHaveURL("/profile")

  await page.getByLabel("Ihr Name").fill("Anna Weber")
  await page.getByRole("button", { name: "Name speichern" }).click()
  await expect(page.getByText("Ihr Name wurde gespeichert.")).toBeVisible()
  await expect(menu).toHaveText("AW")

  await page.getByLabel("Aktuelles Passwort", { exact: true }).fill(password)
  await page.getByLabel("Neues Passwort", { exact: true }).fill("ein-neues-passwort")
  await page.getByLabel("Passwort wiederholen", { exact: true }).fill("ein-neues-passwort")
  await page.getByRole("button", { name: "Passwort ändern" }).click()
  await expect(page.getByText("Ihr Passwort wurde geändert.")).toBeVisible()

  await page.getByLabel("Neue E-Mail-Adresse").fill(changed.email)
  await page.getByRole("button", { name: "E-Mail-Adresse ändern" }).click()
  await expect(page.getByText("Falls die neue Adresse verwendet werden kann")).toBeVisible()
  await page.goto(await emailChangeLink(account.email, changed.email, "confirmed"))
  await expect(page.getByText("Änderung bestätigt.")).toBeVisible()
  await page.goto(await emailChangeLink(account.email, changed.email, "changed"))
  await expect(page.getByText("Ihre E-Mail-Adresse wurde geändert.")).toBeVisible()
  await expect(page.getByText(`Sie melden sich mit ${changed.email} an.`)).toBeVisible()

  await menu.click()
  await page.getByRole("menuitem", { name: "Abmelden" }).click()
  await expect(page).toHaveURL("/login")
  await page.getByLabel("E-Mail-Adresse").fill(changed.email)
  await page.getByLabel("Passwort", { exact: true }).fill("ein-neues-passwort")
  await page.getByRole("button", { name: "Anmelden" }).click()
  await expect(page).toHaveURL("/dashboard")
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Anna Weber")
})
