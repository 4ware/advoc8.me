import { describe, expect, mock, test } from "bun:test"
import type { Resend } from "resend"
import { createResendTransport, EmailError, isReservedAddress, type EmailMessage } from "./transport"

const message: EmailMessage = {
  to: ["kanzlei@advoc8.me"],
  subject: "Hallo",
  html: "<p>Hallo</p>",
  text: "Hallo",
  idempotencyKey: "welcome/user-1",
  category: "welcome",
}

function setup(response: unknown = { data: { id: "email-1" }, error: null }) {
  const send = mock<(...args: unknown[]) => Promise<unknown>>(async () => response)
  const transport = createResendTransport(
    { emails: { send } } as unknown as Pick<Resend, "emails">,
    "advoc8.me <noreply@advoc8.me>"
  )
  return { send, transport }
}

describe("createResendTransport", () => {
  test("sends with sender, category tag and idempotency key", async () => {
    const { send, transport } = setup()
    expect(await transport(message)).toEqual({ status: "sent", id: "email-1" })
    expect(send).toHaveBeenCalledWith(
      {
        from: "advoc8.me <noreply@advoc8.me>",
        to: ["kanzlei@advoc8.me"],
        subject: "Hallo",
        html: "<p>Hallo</p>",
        text: "Hallo",
        tags: [{ name: "category", value: "welcome" }],
      },
      { idempotencyKey: "welcome/user-1" }
    )
  })

  test("throws when Resend returns an error", async () => {
    const { transport } = setup({
      data: null,
      error: { name: "rate_limit_exceeded", message: "Too many requests" },
    })
    const error = await transport(message).catch((e: unknown) => e)
    expect(error).toBeInstanceOf(EmailError)
    expect((error as EmailError).code).toBe("rate_limit_exceeded")
  })

  test("never sends to reserved domains", async () => {
    const { send, transport } = setup()
    expect(await transport({ ...message, to: ["e2e@advoc8.test"] })).toEqual({
      status: "skipped",
      reason: "reserved-domain",
    })
    expect(send).not.toHaveBeenCalled()
  })

  test("drops only the reserved recipients", async () => {
    const { send, transport } = setup()
    await transport({ ...message, to: ["e2e@advoc8.test", "kanzlei@advoc8.me"] })
    expect(send.mock.calls[0]?.[0]).toMatchObject({ to: ["kanzlei@advoc8.me"] })
  })
})

describe("isReservedAddress", () => {
  test.each(["a@advoc8.test", "a@example.com", "a@mail.example.org", "a@x.invalid", "a@localhost"])(
    "%s is reserved",
    (address) => expect(isReservedAddress(address)).toBe(true)
  )
  test.each(["a@advoc8.me", "a@myexample.com", "a@test.de", "delivered@resend.dev"])(
    "%s is not reserved",
    (address) => expect(isReservedAddress(address)).toBe(false)
  )
})
