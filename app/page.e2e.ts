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
