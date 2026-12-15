import { expect, test } from "@playwright/test"

test("landing page shows the hero and product preview", async ({ page }) => {
  await page.goto("/")
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Mehr Recht.")
  await expect(page.getByText("Guten Morgen, Julia.")).toBeVisible()
  await expect(page.getByText("Müller ./. Schmidt", { exact: true })).toBeVisible()
})

test("FAQ items expand and collapse", async ({ page }) => {
  await page.goto("/")
  const trigger = page.getByRole("button", { name: "Was bedeutet Open Source für meine Kanzlei?" })
  await trigger.scrollIntoViewIfNeeded()
  await trigger.click()
  await expect(page.getByText("der Quellcode öffentlich einsehbar ist")).toBeVisible()
})

test("navigation anchors scroll to their sections", async ({ page }) => {
  await page.goto("/")
  await page
    .getByRole("navigation", { name: "Hauptnavigation" })
    .getByRole("link", { name: "Open Source" })
    .click()
  await expect(page).toHaveURL(/#open-source/)
  await expect
    .poll(async () => page.evaluate(() => window.scrollY), { timeout: 5000 })
    .toBeGreaterThan(0)
})

test("scrolling is smooth unless the user prefers reduced motion", async ({ page }) => {
  await page.goto("/")
  const behavior = await page.evaluate(
    () => getComputedStyle(document.documentElement).scrollBehavior
  )
  expect(behavior).toBe("smooth")
})

test("scrolling is instant with prefers-reduced-motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" })
  await page.goto("/")
  const behavior = await page.evaluate(
    () => getComputedStyle(document.documentElement).scrollBehavior
  )
  expect(behavior).toBe("auto")
})

test("theme switcher in the navbar toggles dark mode", async ({ page }) => {
  await page.goto("/")
  const isDark = () =>
    page.evaluate(() => document.documentElement.classList.contains("dark"))
  const initial = await isDark()

  await page.getByRole("button", { name: "Farbschema wechseln" }).click()
  await expect.poll(isDark).toBe(!initial)

  await page.getByRole("button", { name: "Farbschema wechseln" }).click()
  await expect.poll(isDark).toBe(initial)
})

test("demo dialog opens an explorable preview and closes with Escape", async ({ page }) => {
  await page.goto("/")
  const trigger = page.getByRole("main").getByRole("button", { name: "Demo entdecken" })
  await trigger.click()

  const dialog = page.getByRole("dialog", { name: "Ihre Kanzlei auf einen Blick." })
  await expect(dialog).toBeVisible()
  await dialog.getByRole("button", { name: "Mandanten" }).click()
  await expect(dialog.getByText("Anna Müller")).toBeVisible()

  await page.keyboard.press("Escape")
  await expect(dialog).toBeHidden()
  await expect(trigger).toBeFocused()
})

test("mobile menu navigates to a section", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto("/")
  const nav = page.getByRole("navigation", { name: "Hauptnavigation" })
  await expect(nav).toBeHidden()

  await page.getByRole("button", { name: "Menü öffnen" }).click()
  await nav.getByRole("link", { name: "FAQ" }).click()
  await expect(page).toHaveURL(/#faq/)
  await expect(nav).toBeHidden()
})

for (const width of [320, 390, 768, 1000, 1280, 1920]) {
  test(`page does not scroll sideways at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 })
    await page.goto("/")
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth
    )
    expect(overflow).toBe(0)
  })
}

test("serves the advoc8 favicon", async ({ page, request }) => {
  await page.goto("/")
  const svgHref = await page
    .locator('link[rel="icon"][type="image/svg+xml"]')
    .getAttribute("href")
  const svg = await request.get(svgHref!)
  expect(svg.ok()).toBe(true)
  expect(await svg.text()).toContain("#0A2463")
  expect((await request.get("/favicon.ico")).ok()).toBe(true)
})
