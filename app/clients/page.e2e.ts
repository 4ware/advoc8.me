import { readFile } from "node:fs/promises"
import { expect, test, type Page } from "@playwright/test"
import {
  createAccount,
  deleteAccount,
  password,
  portalInvitationLink,
  signUp,
  verificationLink,
} from "@/tests/e2e-auth"

const owner = createAccount()
const invited = { ...createAccount(), name: "Anna Schmidt" }
test.afterAll(async () => {
  await deleteAccount(owner)
  await deleteAccount(invited)
})

const openTab = (page: Page, name: string) =>
  page
    .getByRole("navigation", { name: "Bereiche des Mandanten" })
    .getByRole("link", { name })
    .click()

test("manages clients from the first inquiry to the portal", async ({ page, browser }) => {
  test.slow()
  await signUp(page, owner)
  await page.goto(await verificationLink(owner.email))
  await page.getByRole("link", { name: "Mandanten" }).click()
  await expect(page.getByText("Noch keine Mandanten.")).toBeVisible()

  // A company that the next client has a dispute with.
  await page.getByRole("link", { name: "Mandant anlegen" }).click()
  await expect(page).toHaveURL("/clients/new")
  await page.getByLabel("Art").selectOption("Unternehmen")
  await page.getByLabel("Firmenname").fill("Nordbau GmbH")
  await page.getByRole("button", { name: "Mandant anlegen" }).click()
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Nordbau GmbH.")

  await page.goto("/clients/new")
  await page.getByLabel("Vorname").fill("Anna")
  await page.getByLabel("Nachname").fill("Schmidt")
  await page.getByLabel("E-Mail-Adresse").fill(invited.email)
  await page.getByLabel("Namen für die Konfliktprüfung").fill("Nordbau")
  await page.getByRole("button", { name: "Mandant anlegen" }).click()
  await expect(page.getByText("Möglicher Konflikt")).toBeVisible()
  await page.getByRole("button", { name: "Trotzdem als Anfrage anlegen" }).click()
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Anna Schmidt.")

  // The mandate waits for the decision on the conflict.
  await page.getByRole("button", { name: "Mandat annehmen" }).click()
  await expect(page.getByText("Bitte schließen Sie zuerst die Konfliktprüfung")).toBeVisible()
  await openTab(page, "Konfliktprüfung")
  await page.getByLabel("Begründung").fill("Namensgleichheit, andere Firma")
  await page.getByRole("button", { name: "Entscheidung speichern" }).click()
  await expect(page.getByText("Namensgleichheit, andere Firma")).toBeVisible()
  await page.getByRole("button", { name: "Mandat annehmen" }).click()
  await expect(page.getByRole("button", { name: "Mandat beenden" })).toBeVisible()

  const dialog = page.getByRole("dialog")
  await openTab(page, "Kontakte")
  await page.getByRole("button", { name: "Kontakt hinzufügen" }).click()
  await dialog.getByLabel("Name").fill("Tom Schmidt")
  await dialog.getByRole("button", { name: "Speichern" }).click()
  await expect(page.getByRole("listitem").filter({ hasText: "Tom Schmidt" })).toBeVisible()

  await openTab(page, "Portal")
  await page.getByRole("button", { name: "Zum Portal einladen" }).click()
  await expect(page.getByText(`Einladung an ${invited.email} geschickt`)).toBeVisible()

  // The client sets up their access in their own browser.
  const other = await browser.newPage()
  await other.goto(await portalInvitationLink(invited.email))
  await other.getByLabel("Ihr Name").fill(invited.name)
  await other.getByLabel("Passwort", { exact: true }).fill(password)
  await other.getByLabel("Passwort wiederholen", { exact: true }).fill(password)
  await other.getByRole("button", { name: "Zugang einrichten" }).click()
  await expect(other).toHaveURL("/portal")
  await other.getByRole("link", { name: "Nachrichten" }).click()
  await other.getByLabel("Betreff").fill("Frage zum Termin")
  await other.getByLabel("Nachricht", { exact: true }).fill("Wann soll ich kommen?")
  await other.getByRole("button", { name: "Nachricht senden" }).click()
  await expect(other.getByText("Ihre Nachricht ist bei der Kanzlei.")).toBeVisible()

  await page.reload()
  await openTab(page, "Kommunikation")
  await expect(page.getByText("Wann soll ich kommen?")).toBeVisible()
  const addEntry = async (channel: string, subject: string, button: string) => {
    await page.getByRole("button", { name: "Eintrag hinzufügen" }).click()
    await dialog.getByLabel("Art").selectOption(channel)
    await dialog.getByLabel("Betreff").fill(subject)
    await dialog.getByRole("button", { name: button }).click()
    await expect(dialog).toBeHidden()
    await expect(page.getByText(subject)).toBeVisible()
  }
  await addEntry("Interne Notiz", "Nur für uns", "Speichern")
  await addEntry("Portalnachricht", "Am Montag um zehn", "Nachricht senden")

  await other.goto("/portal?tab=messages")
  await expect(other.getByText("Am Montag um zehn")).toBeVisible()
  await expect(other.getByText("Nur für uns")).toHaveCount(0)
  // Logging in leads clients to the portal and never into the Kanzlei.
  await other.goto("/clients")
  await expect(other).toHaveURL("/portal")
  await other.close()

  await openTab(page, "Datenschutz")
  await expect(page.getByRole("button", { name: "Mandant löschen" })).toBeDisabled()
  const download = page.waitForEvent("download")
  await page.getByRole("button", { name: "Datenauskunft herunterladen" }).click()
  const file = await readFile(await (await download).path(), "utf8")
  expect(file).toContain("Wann soll ich kommen?")
  expect(file).not.toContain("Nordbau")
  await expect(page.getByText("Datenauskunft erstellt")).toBeVisible()

  // Nordbau never became a mandate and can be deleted right away.
  await page.goto("/clients")
  await page.getByLabel("Mandanten suchen").fill("nordb")
  await expect(page.getByRole("link", { name: "Anna Schmidt" })).toHaveCount(0)
  await page.getByRole("link", { name: "Nordbau GmbH" }).click()
  await openTab(page, "Datenschutz")
  await page.getByRole("button", { name: "Mandant löschen" }).click()
  await dialog.getByRole("button", { name: "Endgültig löschen" }).click()
  await expect(page).toHaveURL("/clients")
  await expect(page.getByRole("link", { name: "Anna Schmidt" })).toBeVisible()
  await expect(page.getByRole("link", { name: "Nordbau GmbH" })).toHaveCount(0)
})
