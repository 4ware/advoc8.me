import { describe, expect, test } from "bun:test"
import { getEmailEnv } from "./env"

describe("getEmailEnv", () => {
  test("returns valid settings", () => {
    const env = { RESEND_API_KEY: "re_123", EMAIL_FROM: "advoc8.me <noreply@advoc8.me>" }
    expect(getEmailEnv(env)).toEqual(env)
  })

  test("names every missing setting", () => {
    expect(() => getEmailEnv({})).toThrow(/RESEND_API_KEY is missing; EMAIL_FROM is missing/)
  })

  test("does not repeat a malformed key in the error", () => {
    const read = () => getEmailEnv({ RESEND_API_KEY: "secret", EMAIL_FROM: "a@advoc8.me" })
    expect(read).toThrow(/must be a Resend key/)
    expect(read).not.toThrow(/secret/)
  })
})
