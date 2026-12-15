import { expect, test, type Page } from "@playwright/test"
import {
  createAccount,
  deleteAccount,
  password,
  resetLink,
  signUp,
  verificationLink,
} from "@/tests/e2e-auth"

const account = createAccount()
test.afterAll(() => deleteAccount(account))

async function login(page: Page, secret: string) {
  await page.getByLabel("E-Mail-Adresse").fill(account.email)
  await page.getByLabel("Passwort", { exact: true }).fill(secret)
  await page.getByRole("button", { name: "Anmelden" }).click()
}

test("login needs a confirmed email, and a forgotten password can be reset", async ({ page, browser }) => {
  test.slow()
  await signUp(page, account)
  await page.goto("/login")
  await login(page, password)
  await expect(page.getByText("Bitte bestätigen Sie zuerst Ihre E-Mail-Adresse.")).toBeVisible()

  // Confirm in another browser, so this one stays logged out.
  const other = await browser.newPage()
  await other.goto(await verificationLink(account.email))
  await expect(other).toHaveURL("/dashboard")

  await page.getByRole("link", { name: "Passwort vergessen?" }).click()
  await expect(page).toHaveURL("/forgot-password")
  await page.getByLabel("E-Mail-Adresse").fill(account.email)
  await page.getByRole("button", { name: "Link anfordern" }).click()
  await expect(page.getByRole("heading", { name: "Bitte prüfen Sie Ihr Postfach." })).toBeVisible()

  const link = await resetLink(account.email)
  await page.goto(link)
  await page.getByLabel("Neues Passwort", { exact: true }).fill("ein-neues-passwort")
  await page.getByLabel("Passwort wiederholen", { exact: true }).fill("ein-neues-passwort")
  await page.getByRole("button", { name: "Passwort speichern" }).click()
  await expect(page.getByText("Ihr Passwort wurde geändert.")).toBeVisible()

  await login(page, password)
  await expect(page.getByText("E-Mail-Adresse oder Passwort ist falsch.")).toBeVisible()
  await login(page, "ein-neues-passwort")
  await expect(page).toHaveURL("/dashboard")

  // The reset ended the other session, and the link works only once.
  await other.goto("/dashboard")
  await expect(other).toHaveURL("/login")
  await other.goto(link)
  await expect(other.getByText("Dieser Link ist ungültig oder abgelaufen.")).toBeVisible()
  await other.close()
})
