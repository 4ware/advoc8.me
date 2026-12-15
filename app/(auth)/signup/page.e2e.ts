import { expect, test } from "@playwright/test"
import { createAccount, deleteAccount, signUp, verificationLink } from "@/tests/e2e-auth"

const account = createAccount()
test.afterAll(() => deleteAccount(account))

test("signup, email confirmation and dashboard", async ({ page }) => {
  await signUp(page, account)

  // Not logged in until the email address is confirmed.
  await page.goto("/dashboard")
  await expect(page).toHaveURL("/login")

  await page.goto(await verificationLink(account.email))
  await expect(page).toHaveURL("/dashboard")
  await expect(page.getByRole("heading", { level: 1 })).toContainText(account.name)
  await expect(page.getByText(account.organizationName)).toBeVisible()
  await expect(page.getByText("Inhaber")).toBeVisible()

  // The dashboard is the default page while logged in.
  for (const path of ["/", "/login", "/signup"]) {
    await page.goto(path)
    await expect(page).toHaveURL("/dashboard")
  }

  await page.getByRole("button", { name: "Benutzermenü" }).click()
  await page.getByRole("menuitem", { name: "Abmelden" }).click()
  await expect(page).toHaveURL("/login")
  await page.goto("/")
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Mehr Recht.")
})

test("signup checks the repeated password", async ({ page }) => {
  await page.goto("/signup")
  await page.getByLabel("Passwort", { exact: true }).fill("sicheres-passwort")
  await page.getByLabel("Passwort wiederholen", { exact: true }).fill("anderes-passwort")
  await page.getByRole("button", { name: "Kanzlei registrieren" }).click()
  await expect(page.getByText("Die Passwörter stimmen nicht überein.")).toBeVisible()
  await expect(page.getByText("Bitte geben Sie den Kanzleinamen ein.")).toBeVisible()
})
