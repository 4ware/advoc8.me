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

test("theme menu in the navbar offers light, dark and system", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" })
  await page.goto("/")
  const html = page.locator("html")
  const choose = async (name: string) => {
    await page.getByRole("button", { name: "Farbschema wechseln" }).click()
    await page.getByRole("menuitemradio", { name }).click()
  }
  await choose("Dunkel")
  await expect(html).toHaveClass(/\bdark\b/)
  await page.reload()
  await expect(html).toHaveClass(/\bdark\b/)
  await choose("Hell")
  await expect(html).not.toHaveClass(/\bdark\b/)

  // Follows the device, also when it changes.
  await choose("System")
  await page.emulateMedia({ colorScheme: "dark" })
  await expect(html).toHaveClass(/\bdark\b/)
})

test("header and hero lead to login and signup", async ({ page }) => {
  await page.goto("/")
  await page.getByRole("banner").getByRole("link", { name: "Anmelden" }).click()
  await expect(page).toHaveURL("/login")

  await page.goto("/")
  await page
    .getByRole("main")
    .getByRole("link", { name: "Kanzlei registrieren", exact: true })
    .first()
    .click()
  await expect(page).toHaveURL("/signup")
})

test("open source dialog closes with Escape and returns the focus", async ({ page }) => {
  await page.goto("/")
  const trigger = page.getByRole("button", { name: "Das offene Projekt entdecken" })
  await trigger.click()
  const dialog = page.getByRole("dialog", { name: "Offener Code. Gemeinsame Zukunft." })
  await expect(dialog).toBeVisible()
  await page.keyboard.press("Escape")
  await expect(dialog).toBeHidden()
  await expect(trigger).toBeFocused()
})

test("mobile menu links to login and signup", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 })
  await page.goto("/")
  await page.getByRole("button", { name: "Menü öffnen" }).click()
  const nav = page.getByRole("navigation", { name: "Hauptnavigation" })
  await expect(nav.getByRole("link", { name: "Anmelden" })).toBeVisible()
  await nav.getByRole("link", { name: "Kanzlei registrieren" }).click()
  await expect(page).toHaveURL("/signup")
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

for (const width of [320, 390, 761, 768, 1000, 1280, 1920]) {
  test(`page does not scroll sideways at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 })
    await page.goto("/")
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth
    )
    expect(overflow).toBe(0)

    // The page clips overflow, so check the header's last control as well.
    await page.getByRole("button", { name: "Farbschema wechseln" }).waitFor()
    const last = await page.getByRole("banner").locator("a:visible, button:visible").last().boundingBox()
    expect(last!.x + last!.width).toBeLessThanOrEqual(width)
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
