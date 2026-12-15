import { expect, test } from "@playwright/test"
import { createAccount, deleteAccount, signUp, verificationLink } from "@/tests/e2e-auth"
import { deleteFiles } from "@/tests/e2e-files"

const owner = createAccount()
test.afterAll(async () => {
  await deleteFiles(owner.email)
  await deleteAccount(owner)
})

test("shows changes to a client and a deleted document", async ({ page }) => {
  test.setTimeout(90_000)
  await signUp(page, owner)
  await page.goto(await verificationLink(owner.email))
  await page.goto("/clients/new")
  await page.getByLabel("Vorname").fill("Anna")
  await page.getByLabel("Nachname").fill("Schmidt")
  await page.getByLabel("Ort", { exact: true }).fill("Berlin")
  await page.getByRole("button", { name: "Mandant anlegen" }).click()
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Anna Schmidt.")
  await page.getByLabel("Ort", { exact: true }).fill("Bonn")
  await page.getByRole("button", { name: "Änderungen speichern" }).click()
  await expect(page.getByText("Die Stammdaten sind gespeichert.")).toBeVisible()

  const tabs = page.getByRole("navigation", { name: "Bereiche des Mandanten" })
  await tabs.getByRole("link", { name: "Änderungen" }).click()
  await expect(page.getByText("Version 2: Geändert")).toBeVisible()
  await expect(page.getByRole("row", { name: "Ort Berlin Bonn" })).toBeVisible()

  await page.goto("/documents/new")
  await page.getByLabel("Bezeichnung").fill("Vollmacht")
  await page.getByLabel("Inhalt des Dokuments").fill("Text")
  await page.getByRole("button", { name: "Dokument erstellen" }).click()
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Vollmacht.")
  await expect(page.getByText("Version 1: Angelegt")).toBeVisible()
  await page.getByRole("button", { name: "Löschen", exact: true }).click()
  await page.getByRole("button", { name: "Endgültig löschen" }).click()
  await expect(page).toHaveURL("/documents")

  await page.getByRole("link", { name: "Änderungen" }).click()
  await page.getByLabel("Nach Aktion filtern").selectOption("Gelöscht")
  const entry = page.getByRole("list", { name: "Änderungen" }).getByRole("listitem")
  await expect(entry).toHaveCount(1)
  await expect(entry).toContainText("Dokument Vollmacht")
  await entry.getByText("Werte").click()
  await expect(entry.getByRole("row", { name: /^Datei Dateiversion 1/ })).toBeVisible()
})

test("needs a login", async ({ page }) => {
  await page.goto("/versions")
  await expect(page).toHaveURL(/\/login/)
})
