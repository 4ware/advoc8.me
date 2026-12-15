import { z } from "zod"
import { findFrameFee, getMiddleFee, valueFees } from "@/features/billing/lib/fee-schedule"
import {
  absences,
  billingModels,
  itemSchema,
  paymentInputSchema,
  settingsSchema,
  termsSchema,
  timeInputSchema,
  vatModes,
  type BillingSettings,
  type Rates,
  type InvoiceItem,
  type Terms,
  type TimeInput,
} from "@/features/billing/types/billing"
import { parseDuration } from "@/lib/format-duration"
import { parseMoney, toMoneyInput } from "@/lib/money"

// Forms hold text; these turn it into what the API takes.

const moneyError = "Bitte geben Sie einen Betrag ein, zum Beispiel 250,00."
const money = z.string().transform((text, ctx) => {
  const cents = parseMoney(text)
  if (cents !== null) return cents
  ctx.addIssue({ code: "custom", message: moneyError })
  return z.NEVER
})
const optionalMoney = z.string().transform((text, ctx) => {
  const cents = text.trim() ? parseMoney(text) : 0
  if (cents !== null) return cents
  ctx.addIssue({ code: "custom", message: moneyError })
  return z.NEVER
})
const toOptionalMoney = (cents: number | null) => (cents ? toMoneyInput(cents) : "")
const wholeNumber = (text: string) => (/^\d{1,6}$/.test(text.trim()) ? Number(text) : NaN)

export const settingsFormSchema = z
  .object({
    street: z.string(),
    postalCode: z.string(),
    city: z.string(),
    taxNumber: z.string(),
    vatMode: z.enum(vatModes),
    accountHolder: z.string(),
    iban: z.string(),
    bankName: z.string(),
    paymentDays: z.string().refine((text) => wholeNumber(text) <= 90, {
      error: "Bitte geben Sie 0 bis 90 Tage ein.",
    }),
  })
  .transform((values) => ({ ...values, paymentDays: wholeNumber(values.paymentDays) }))
  .pipe(settingsSchema)
export type SettingsFormValues = z.input<typeof settingsFormSchema>
export const toSettingsForm = (settings: BillingSettings | null): SettingsFormValues => ({
  street: settings?.street ?? "",
  postalCode: settings?.postalCode ?? "",
  city: settings?.city ?? "",
  taxNumber: settings?.taxNumber ?? "",
  vatMode: settings?.vatMode ?? "standard",
  accountHolder: settings?.accountHolder ?? "",
  iban: settings?.iban.replace(/(.{4})(?=.)/g, "$1 ") ?? "",
  bankName: settings?.bankName ?? "",
  paymentDays: String(settings?.paymentDays ?? 14),
})

export const termsFormSchema = z
  .object({
    model: z.enum(billingModels),
    disputeValue: optionalMoney.transform((cents) => cents || null),
    hourlyRate: optionalMoney,
    increment: z.string().transform(Number),
    flatFee: optionalMoney,
    agreedOn: z.string(),
    note: z.string(),
    applyRate: z.boolean(),
  })
  // Keeps `applyRate` apart: it is an instruction, not part of the terms.
  .transform(({ applyRate, ...terms }, ctx) => {
    const parsed = termsSchema.safeParse(terms)
    if (parsed.success) return { terms: parsed.data, applyRate }
    for (const { path, message } of parsed.error.issues) {
      ctx.addIssue({ code: "custom", path, message })
    }
    return z.NEVER
  })
export type TermsFormValues = z.input<typeof termsFormSchema>
export const toTermsForm = (terms: Terms): TermsFormValues => ({
  model: terms.model,
  disputeValue: toOptionalMoney(terms.disputeValue),
  hourlyRate: toOptionalMoney(terms.hourlyRate),
  increment: String(terms.increment),
  flatFee: toOptionalMoney(terms.flatFee),
  agreedOn: terms.agreedOn,
  note: terms.note,
  applyRate: false,
})

/** Empty fields have no rate of their own; 0 is one. */
const ownRate = z.string().transform((text, ctx) => {
  if (!text.trim()) return null
  const cents = parseMoney(text)
  if (cents !== null) return cents
  ctx.addIssue({ code: "custom", message: moneyError })
  return z.NEVER
})

export const ratesFormSchema = z
  .object({ lawyer: ownRate, employee: ownRate, trainee: ownRate, applyRate: z.boolean() })
  .transform(({ applyRate, ...rates }) => ({ rates, applyRate }))
export const toRatesForm = (rates: Rates): z.input<typeof ratesFormSchema> => {
  const toInput = (rate: number | null) => (rate === null ? "" : toMoneyInput(rate))
  return {
    lawyer: toInput(rates.lawyer),
    employee: toInput(rates.employee),
    trainee: toInput(rates.trainee),
    applyRate: false,
  }
}

export const timeFormSchema = z
  .object({
    performedOn: z.string(),
    activity: timeInputSchema.shape.activity,
    description: z.string(),
    duration: z.string().transform((text, ctx) => {
      const minutes = parseDuration(text)
      if (minutes !== null) return minutes
      ctx.addIssue({ code: "custom", message: "Bitte zum Beispiel 1:30 oder 90 eingeben." })
      return z.NEVER
    }),
    billable: z.boolean(),
    /** Empty takes the rate that applies to the person in the case. */
    hourlyRate: ownRate,
  })
  .transform(({ duration, ...values }, ctx): TimeInput => {
    const parsed = timeInputSchema.safeParse({ ...values, minutes: duration })
    if (parsed.success) return parsed.data
    for (const { path, message } of parsed.error.issues) {
      ctx.addIssue({
        code: "custom",
        path: path[0] === "minutes" ? ["duration"] : path,
        message,
      })
    }
    return z.NEVER
  })
export type TimeFormValues = z.input<typeof timeFormSchema>

export const paymentFormSchema = z
  .object({
    kind: paymentInputSchema.shape.kind,
    amount: money,
    paidOn: z.string(),
    note: z.string(),
  })
  .pipe(paymentInputSchema)

// Items of an invoice

/** Everything that can be added: `value-fee:2300`, `frame-fee:4100`, `postal` … */
export const itemFormSchema = z
  .object({
    choice: z.string(),
    value: z.string(),
    rate: z.string(),
    amount: z.string(),
    count: z.string(),
    duration: z.enum(absences),
    label: z.string(),
    note: z.string(),
    taxable: z.boolean(),
  })
  .transform((form, ctx): InvoiceItem => {
    const [type, vv = ""] = form.choice.split(":")
    const rate = /^\d(,\d{1,2})?$/.test(form.rate.trim())
      ? Math.round(Number(form.rate.trim().replace(",", ".")) * 100)
      : NaN
    const parsed = itemSchema.safeParse({
      type,
      vv,
      rate,
      value: parseMoney(form.value) ?? NaN,
      amount: parseMoney(form.amount) ?? NaN,
      pages: wholeNumber(form.count),
      km: wholeNumber(form.count),
      duration: form.duration,
      label: form.label,
      note: form.note,
      taxable: form.taxable,
    })
    if (parsed.success) return parsed.data
    for (const { path, message, code } of parsed.error.issues) {
      const key = String(path[0] ?? (type === "frame-fee" ? "amount" : "rate"))
      ctx.addIssue({
        code: "custom",
        path: [key === "pages" || key === "km" ? "count" : key],
        message: code === "custom" || key === "label" || message.startsWith("Angerechnet")
          ? message
          : itemErrors[key] ?? "Bitte prüfen Sie die Eingabe.",
      })
    }
    return z.NEVER
  })
const itemErrors: Record<string, string> = {
  value: "Bitte geben Sie den Gegenstandswert ein, zum Beispiel 10.000.",
  rate: "Bitte geben Sie den Satz ein, zum Beispiel 1,3.",
  amount: moneyError,
  pages: "Bitte geben Sie eine ganze Zahl ein.",
  km: "Bitte geben Sie eine ganze Zahl ein.",
}
export type ItemFormValues = z.input<typeof itemFormSchema>

export const toRateInput = (rate: number) => String(rate / 100).replace(".", ",")

/** The form for an item; without one, a fee by the value of the case. */
export function toItemForm(
  item: InvoiceItem | null,
  disputeValue: number | null
): ItemFormValues {
  const empty: ItemFormValues = {
    choice: "value-fee:2300",
    value: toOptionalMoney(disputeValue),
    rate: "1,3",
    amount: "",
    count: "",
    duration: "short",
    label: "",
    note: "",
    taxable: true,
  }
  if (!item) return empty
  return {
    ...empty,
    choice: "vv" in item ? `${item.type}:${item.vv}` : item.type,
    ...("value" in item ? { value: toMoneyInput(item.value), rate: toRateInput(item.rate) } : {}),
    ...("amount" in item ? { amount: toMoneyInput(item.amount) } : {}),
    ...("note" in item ? { note: item.note } : {}),
    ...(item.type === "copies" ? { count: String(item.pages) } : {}),
    ...(item.type === "distance" ? { count: String(item.km) } : {}),
    ...(item.type === "absence" ? { duration: item.duration } : {}),
    ...(item.type === "custom" ? { label: item.label, taxable: item.taxable } : {}),
  }
}

/** What usually applies when something is chosen. */
export function suggestForChoice(choice: string): Partial<ItemFormValues> {
  const [type, vv] = choice.split(":")
  if (type === "credit") return { rate: "0,65" }
  const fee = valueFees.find((entry) => entry.vv === vv)
  if (fee) return { rate: toRateInput(fee.rate) }
  const frame = findFrameFee(vv)
  return frame ? { amount: toMoneyInput(getMiddleFee(frame)) } : {}
}
