import { describe, expect, test } from "bun:test"
import { AuthRequestError, getErrorMessage, unwrapAuth } from "./auth-error"

describe("unwrapAuth", () => {
  test("returns the data", async () => {
    expect(await unwrapAuth(Promise.resolve({ data: 1, error: null }))).toBe(1)
  })

  test.each([
    [{ code: "INVALID_EMAIL_OR_PASSWORD", status: 401 }, "E-Mail-Adresse oder Passwort ist falsch."],
    [{ status: 429 }, "Zu viele Versuche. Bitte warten Sie einen Moment."],
    [{ code: "SOMETHING_ELSE", status: 500 }, "Das hat leider nicht geklappt. Bitte versuchen Sie es erneut."],
  ])("translates %o", async (error, message) => {
    const thrown = await unwrapAuth(Promise.resolve({ data: null, error })).catch((e: unknown) => e)
    expect(thrown).toBeInstanceOf(AuthRequestError)
    expect(getErrorMessage(thrown)).toBe(message)
  })
})

test("getErrorMessage hides unexpected errors", () => {
  expect(getErrorMessage(new TypeError("fetch failed"))).not.toContain("fetch")
})
