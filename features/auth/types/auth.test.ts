import { describe, expect, test } from "bun:test"
import { resetPasswordSchema, signupSchema } from "./auth"

const valid = {
  organizationName: "Kanzlei Westend",
  name: "Julia Meyer",
  email: "julia@advoc8.test",
  password: "sicheres-passwort",
  passwordRepeat: "sicheres-passwort",
}

const messages = (schema: typeof signupSchema | typeof resetPasswordSchema, value: unknown) =>
  schema.safeParse(value).error?.issues.map((issue) => issue.message) ?? []

describe("signupSchema", () => {
  test("accepts valid input", () => {
    expect(signupSchema.parse(valid)).toEqual(valid)
  })

  test.each([
    [{ organizationName: "  " }, "Bitte geben Sie den Kanzleinamen ein."],
    [{ name: "" }, "Bitte geben Sie Ihren Namen ein."],
    [{ email: "julia" }, "Bitte geben Sie eine gültige E-Mail-Adresse ein."],
    [{ password: "kurz", passwordRepeat: "kurz" }, "Das Passwort muss mindestens 8 Zeichen lang sein."],
    [{ passwordRepeat: "" }, "Bitte wiederholen Sie das Passwort."],
    [{ passwordRepeat: "anderes-passwort" }, "Die Passwörter stimmen nicht überein."],
  ])("rejects %o", (change, message) => {
    expect(messages(signupSchema, { ...valid, ...change })).toEqual([message])
  })

  test("reports a mismatch even while other fields are invalid", () => {
    expect(
      messages(signupSchema, { ...valid, email: "", passwordRepeat: "anderes" })
    ).toContain("Die Passwörter stimmen nicht überein.")
  })
})

describe("resetPasswordSchema", () => {
  test("requires matching passwords", () => {
    expect(
      messages(resetPasswordSchema, { password: "sicheres-passwort", passwordRepeat: "x" })
    ).toEqual(["Die Passwörter stimmen nicht überein."])
  })
})
