import { expect, test } from "@playwright/test"
import { getToday } from "@/features/clients/lib/retention"
import { addDays } from "@/lib/day"
import { formatDate } from "@/lib/format-date"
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

test("controls a deadline with four eyes", async ({ page, browser }) => {
  test.slow()
  const today = getToday()
  await signUp(page, owner)
  await page.goto(await verificationLink(owner.email))

  // A colleague for the second pair of eyes.
  await page.goto("/team")
  await page.getByRole("button", { name: "Mitglied einladen" }).click()
  const dialog = page.getByRole("dialog")
  await dialog.getByLabel("E-Mail-Adresse").fill(invited.email)
  await dialog.getByRole("button", { name: "Einladung senden" }).click()
  await expect(page.getByText(`Einladung an ${invited.email} geschickt`)).toBeVisible()
  const other = await browser.newPage()
  await other.goto(await invitationLink(invited.email))
  await other.getByLabel("Ihr Name").fill(invited.name)
  await other.getByLabel("Passwort", { exact: true }).fill(password)
  await other.getByLabel("Passwort wiederholen", { exact: true }).fill(password)
  await other.getByRole("button", { name: "Konto anlegen und beitreten" }).click()
  await expect(other).toHaveURL("/dashboard")

  // A deadline from a template.
  await page.getByRole("link", { name: "Fristen und Aufgaben" }).click()
  await expect(page.getByText("Keine Einträge.")).toBeVisible()
  await page.getByRole("link", { name: "Eintrag anlegen" }).click()
  await page.getByLabel("Art", { exact: true }).selectOption("Frist")
  await page.getByLabel("Vorlage").selectOption("Berufung einlegen (§ 517 ZPO)")
  await page.getByLabel("Zustellung oder Ereignis am").fill(today)
  await page.getByRole("button", { name: "Frist berechnen" }).click()
  await expect(page.getByLabel("Fristende")).not.toHaveValue("")
  await page.getByRole("button", { name: "Eintrag anlegen" }).click()
  await expect(page).toHaveURL(/\/tasks\/[0-9a-f-]{36}$/)
  await expect(page.getByText("Ungeprüft")).toBeVisible()
  await expect(page.getByText(/muss jemand anderes tun/)).toBeVisible()

  // Moved by the owner, verified by the colleague.
  await page.getByLabel("Fristende").fill(today)
  await page.getByLabel("Vorfrist").fill(today)
  await page.getByRole("button", { name: "Änderungen speichern" }).click()
  await expect(page.getByText("Bitte begründen Sie das neue Datum.")).toBeVisible()
  await page.getByLabel("Grund für das neue Fristende").fill("Verkürzt durch das Gericht")
  await page.getByRole("button", { name: "Änderungen speichern" }).click()
  await expect(page.getByText(/Verkürzt durch das Gericht/)).toBeVisible()
  await other.goto("/tasks?view=control")
  await expect(other.getByText("Noch nicht geprüft (1)")).toBeVisible()
  await other.goto(new URL(page.url()).pathname)
  await other.getByRole("button", { name: `Fristende ${formatDate(today)} bestätigen` }).click()
  await expect(other.getByText(/Geprüft am .* von Lukas Weber/)).toBeVisible()

  // Visible in the calendar and on the dashboard.
  await page.getByRole("link", { name: "Kalender" }).click()
  await expect(
    page.getByRole("listitem", { name: formatDate(today) }).getByText("Berufung einlegen")
  ).toBeVisible()
  await page.goto("/dashboard")
  await page.getByRole("link", { name: "Berufung einlegen" }).click()

  await page.getByRole("button", { name: "Abschließen" }).click()
  await expect(page.getByText(/Bitte halten Sie für das Protokoll fest/)).toBeVisible()
  await page.getByLabel("Vermerk").fill("Per beA eingereicht")
  await page.getByRole("button", { name: "Abschließen" }).click()
  await expect(page.getByRole("button", { name: "Wieder öffnen" })).toBeVisible()

  // Work for a colleague shows up in the team overview.
  await page.goto(`/tasks/new?date=${addDays(today, 1)}`)
  await page.getByLabel("Bezeichnung").fill("Akte anlegen")
  await page.getByLabel("Zuständig").selectOption("Lukas Weber")
  await page.getByRole("button", { name: "Eintrag anlegen" }).click()
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Akte anlegen.")
  await page.goto("/tasks?view=team")
  await expect(page.getByRole("row", { name: "Lukas Weber 0 0 1 0 1" })).toBeVisible()
  await other.goto("/tasks")
  await other.getByRole("button", { name: "Akte anlegen erledigen" }).click()
  await expect(other.getByText("Keine Einträge.")).toBeVisible()
})

test("needs a login", async ({ page }) => {
  for (const path of ["/tasks", "/tasks/new", "/tasks/x", "/calendar"]) {
    await page.goto(path)
    await expect(page).toHaveURL(/\/login/)
  }
  expect((await page.request.post("/api/reminders")).ok()).toBe(false)
})
