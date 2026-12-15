import { expect, test } from "bun:test"
import { emailChangeNotice } from "./email-change-notice"

test("explains only the known steps", () => {
  expect(emailChangeNotice("confirmed")).toContain("Änderung bestätigt.")
  expect(emailChangeNotice("changed")).toBe("Ihre E-Mail-Adresse wurde geändert.")
  for (const other of [undefined, "", "toString", ["changed"]]) {
    expect(emailChangeNotice(other)).toBeUndefined()
  }
})
