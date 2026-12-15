import { expect, test } from "@playwright/test"
import {
  createAccount,
  deleteAccount,
  invitationLink,
  password,
  signUp,
  verificationLink,
} from "@/tests/e2e-auth"

const owner = createAccount()
const invited = { ...createAccount(), name: "Lukas Weber" }
test.afterAll(async () => {
  await deleteAccount(owner)
  await deleteAccount(invited)
})

test("owners invite, edit and remove team members", async ({ page, browser }) => {
  test.slow()
  await signUp(page, owner)
  await page.goto(await verificationLink(owner.email))
  await page.getByRole("link", { name: "Team" }).click()
  await expect(page).toHaveURL("/team")

  await page.getByRole("button", { name: "Mitglied einladen" }).click()
  const dialog = page.getByRole("dialog")
  await dialog.getByLabel("E-Mail-Adresse").fill(invited.email)
  await dialog.getByLabel("Position").selectOption("Referendar")
  await dialog.getByRole("button", { name: "Einladung senden" }).click()
  await expect(page.getByText(`Einladung an ${invited.email} geschickt`)).toBeVisible()

  // The invited person joins in their own browser.
  const other = await browser.newPage()
  await other.goto(await invitationLink(invited.email))
  await expect(other.getByText(owner.organizationName)).toBeVisible()
  await other.getByLabel("Ihr Name").fill(invited.name)
  await other.getByLabel("Passwort", { exact: true }).fill(password)
  await other.getByLabel("Passwort wiederholen", { exact: true }).fill(password)
  await other.getByRole("button", { name: "Konto anlegen und beitreten" }).click()
  await expect(other).toHaveURL("/dashboard")
  await expect(other.getByText(owner.organizationName)).toBeVisible()
  await expect(other.getByRole("link", { name: "Team" })).toHaveCount(0)
  await other.goto("/team")
  await expect(other).toHaveURL("/dashboard")

  // As an admin they see the team.
  await page.reload()
  const actions = page.getByRole("button", { name: `Aktionen für ${invited.name}` })
  await actions.click()
  await page.getByRole("menuitem", { name: "Bearbeiten" }).click()
  await dialog.getByLabel("Position").selectOption("Anwalt")
  await dialog.getByRole("checkbox", { name: "Admin" }).click()
  await dialog.getByRole("button", { name: "Speichern" }).click()
  await expect(dialog).toBeHidden()
  await expect(page.getByRole("listitem").filter({ hasText: invited.name })).toContainText("Admin")
  await other.reload()
  await other.getByRole("link", { name: "Team" }).click()
  await expect(other).toHaveURL("/team")
  await expect(other.getByText(owner.email)).toBeVisible()

  await actions.click()
  await page.getByRole("menuitem", { name: "Entfernen" }).click()
  await dialog.getByRole("button", { name: "Entfernen" }).click()
  await expect(actions).toHaveCount(0)
  await other.goto("/dashboard")
  await expect(other).toHaveURL("/login")
  await other.close()
})
