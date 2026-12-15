import { describe, expect, test } from "bun:test"
import { createOrganizationSlug } from "./organization-slug"

describe("createOrganizationSlug", () => {
  test.each([
    ["Kanzlei Müller & Söhne", "kanzlei-mueller-soehne-x1"],
    ["  René Weiß  ", "rene-weiss-x1"],
    ["§§§", "kanzlei-x1"],
    ["a".repeat(80), `${"a".repeat(40)}-x1`],
  ])("%s", (name, slug) => {
    expect(createOrganizationSlug(name, "x1")).toBe(slug)
  })

  test("differs for equal names", () => {
    expect(createOrganizationSlug("Kanzlei")).not.toBe(createOrganizationSlug("Kanzlei"))
  })
})
