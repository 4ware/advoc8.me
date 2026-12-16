import { readFile } from "node:fs/promises"
import { expect, test, type Browser } from "@playwright/test"
import { Document, Image, Page as PdfPage, renderToBuffer } from "@react-pdf/renderer"
import { createElement } from "react"
import { deleteFiles } from "@/tests/e2e-files"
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
  await deleteFiles(owner.email)
  await deleteAccount(owner)
  await deleteAccount(invited)
})

/** A page that only exists as a picture, like from a scanner. */
async function scan(browser: Browser, text: string) {
  const page = await browser.newPage({ viewport: { width: 1000, height: 600 } })
  await page.setContent(`<p style="font:40px serif;padding:40px">${text}</p>`)
  const image = await page.screenshot()
  await page.close()
  const style = { width: "100%" }
  const pdf = await renderToBuffer(
    createElement(
      Document,
      null,
      createElement(PdfPage, { size: "A4" }, createElement(Image, { src: image, style })),
      createElement(PdfPage, { size: "A4" }, createElement(Image, { src: image, style }))
    )
  )
  return { image, pdf }
}

test("keeps, finds, creates and shares documents", async ({ page, browser }) => {
  test.setTimeout(110_000)
  await signUp(page, owner)
  await page.goto(await verificationLink(owner.email))
  const requests: string[] = []
  page.on("request", (request) => requests.push(request.url()))

  await page.goto("/clients/new")
  await page.getByLabel("Anrede").fill("Frau")
  await page.getByLabel("Vorname").fill("Anna")
  await page.getByLabel("Nachname").fill("Schmidt")
  await page.getByRole("button", { name: "Mandant anlegen" }).click()
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Anna Schmidt.")
  const clientUrl = page.url().split("?")[0]

  // Scans become searchable.
  const { image, pdf } = await scan(browser, "Die Kündigung des Mietvertrages erfolgte fristlos.")
  await page.goto(`${clientUrl}?tab=documents`)
  await expect(page.getByText("Noch keine Dokumente.")).toBeVisible()
  await page.getByRole("button", { name: "Hochladen" }).click()
  const dialog = page.getByRole("dialog")
  const files = dialog.locator(".uppy-Dashboard-input").first()
  await files.setInputFiles({
    name: "Programm.exe",
    mimeType: "application/octet-stream",
    buffer: Buffer.from("x"),
  })
  await expect(dialog.getByText(/nur folgende Dateitypen/).first()).toBeVisible()
  // The server looks at the content; what it refuses can be removed.
  let attempts = 0
  page.on("request", (request) => {
    if (request.method() === "POST" && request.url().endsWith("/api/documents")) attempts++
  })
  await files.setInputFiles({
    name: "Falsch.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("kein PDF"),
  })
  await dialog.getByRole("button", { name: "Eine Datei hochladen" }).click()
  await expect(dialog.getByText(/^Falsch.pdf: Dieses Dateiformat geht leider nicht/)).toBeVisible()
  expect(attempts).toBe(1)
  await dialog.getByRole("button", { name: "Datei Falsch.pdf entfernen" }).click()
  await dialog.getByLabel("Art").selectOption("Beweismittel")
  await files.setInputFiles([
    { name: "Schreiben.pdf", mimeType: "application/pdf", buffer: pdf },
    { name: "Foto.png", mimeType: "image/png", buffer: image },
  ])
  await dialog.getByRole("button", { name: "2 Dateien hochladen" }).click()
  await expect(dialog).toBeHidden()
  await expect(page.getByRole("link", { name: "Schreiben" })).toBeVisible()
  await expect(page.getByText(/noch nicht durchsuchbar/)).toBeVisible()
  await expect(page.getByText(/noch nicht durchsuchbar/)).toBeHidden({ timeout: 40_000 })
  await page.getByRole("link", { name: "Dokumente", exact: true }).first().click()
  await expect(page).toHaveURL("/documents")
  await page.getByLabel("Dokumente durchsuchen").fill("kündigungen vertrag")
  const results = page.getByRole("list", { name: "Dokumente" })
  await expect(results.getByRole("listitem")).toHaveCount(2)
  await expect(results.locator("mark").first()).toBeVisible()
  await expect(results.getByText("Beweismittel")).toHaveCount(2)

  // The preview draws the pages.
  await results.getByRole("link", { name: "Schreiben" }).click()
  await expect(page.getByText("Seite 1 von 2")).toBeVisible()
  await page.getByRole("button", { name: "Nächste Seite" }).click()
  const canvas = page.getByRole("img", { name: "Seite 2 von 2" })
  await expect
    .poll(() =>
      canvas.evaluate((element: HTMLCanvasElement) => {
        const { data } = element.getContext("2d")!.getImageData(0, 0, element.width, element.height)
        return data.some((value, index) => index % 4 === 0 && value < 80 && data[index + 3] === 255)
      })
    )
    .toBe(true)
  await page.getByRole("button", { name: "Neue Version hochladen" }).click()
  await dialog.getByLabel("Was ist neu?").fill("Nur das Foto")
  await files.setInputFiles({ name: "Foto.png", mimeType: "image/png", buffer: image })
  await dialog.getByRole("button", { name: "Eine Datei hochladen" }).click()
  await expect(page.getByRole("heading", { name: "Vorschau von Version 2" })).toBeVisible()
  await expect(page.getByText("Nur das Foto")).toBeVisible()
  // Recognition and preview run without other companies' servers.
  const origin = new URL(page.url()).origin
  expect(requests.filter((url) => !url.startsWith(origin) && /^https?:/.test(url))).toEqual([])

  // A template becomes a document.
  await page.goto("/documents/templates")
  await page.getByRole("link", { name: "Vorlage anlegen" }).click()
  await page.getByLabel("Bezeichnung").fill("Anschreiben")
  await page.getByLabel("Text", { exact: true }).fill("# Betreff\n")
  await page.getByRole("button", { name: "Briefanrede" }).click()
  await page.getByRole("button", { name: "Vorlage speichern" }).click()
  await page.getByRole("link", { name: "Anschreiben verwenden" }).click()
  await expect(page.getByText("Bitte noch ersetzen: {{mandant.briefanrede}}")).toBeVisible()
  await page.getByLabel("Mandant (optional)").fill("Schmidt")
  await page.getByRole("button", { name: /Anna Schmidt/ }).click()
  await expect(page.getByLabel("Inhalt des Dokuments")).toHaveValue(
    "# Betreff\nSehr geehrte Frau Schmidt,"
  )
  await page.getByLabel("Format").selectOption("PDF")
  await page.getByRole("button", { name: "Dokument erstellen" }).click()
  await expect(page.getByText("Seite 1 von 1")).toBeVisible()

  // Version 1 goes to the client, version 2 stays inside.
  await page.getByRole("button", { name: "Version 1 freigeben" }).click()
  await expect(page.getByText(/Der Mandant sieht Version 1 im Portal/)).toBeVisible()
  await page.getByLabel("Inhalt des Dokuments").fill("Interner Entwurf")
  await page.getByLabel("Was ist neu?").fill("Gekürzt")
  await page.getByRole("button", { name: "Als neue Version speichern" }).click()
  await expect(page.getByRole("heading", { name: "Vorschau von Version 2" })).toBeVisible()
  await expect(page.getByText("Gekürzt")).toBeVisible()
  await expect(page.getByText(/aktuelle Version ist noch nicht freigegeben/)).toBeVisible()
  const firstDownload = page.waitForEvent("download")
  await page.getByRole("button", { name: "Version 1 herunterladen" }).click()
  const original = await readFile(await (await firstDownload).path())

  await page.goto(`${clientUrl}?tab=portal`)
  await page.getByLabel("E-Mail-Adresse").fill(invited.email)
  await page.getByRole("button", { name: "Zum Portal einladen" }).click()
  await expect(page.getByText(`Einladung an ${invited.email} geschickt`)).toBeVisible()
  const other = await browser.newPage()
  await other.goto(await portalInvitationLink(invited.email))
  await other.getByLabel("Ihr Name").fill(invited.name)
  await other.getByLabel("Passwort", { exact: true }).fill(password)
  await other.getByLabel("Passwort wiederholen", { exact: true }).fill(password)
  await other.getByRole("button", { name: "Zugang einrichten" }).click()
  await expect(other).toHaveURL("/portal")
  await other.getByRole("link", { name: "Dokumente" }).click()
  const sharedDownload = other.waitForEvent("download")
  await other.getByRole("button", { name: "Anschreiben herunterladen" }).click()
  const shared = await sharedDownload
  expect(shared.suggestedFilename()).toBe("Anschreiben.pdf")
  expect((await readFile(await shared.path())).equals(original)).toBe(true)
  await expect(other.getByText("Schreiben", { exact: true })).toHaveCount(0)
})

test("needs a login", async ({ page }) => {
  for (const path of ["", "/new", "/x", "/templates", "/templates/new", "/templates/x"]) {
    await page.goto(`/documents${path}`)
    await expect(page).toHaveURL(/\/login/)
  }
})
