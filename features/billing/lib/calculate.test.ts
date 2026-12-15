import { describe, expect, test } from "bun:test"
import type { InvoiceItem } from "@/features/billing/types/billing"
import { isIban, itemSchema } from "@/features/billing/types/billing"
import { calculateInvoice, getTimeAmount, roundUp, splitReceived, toLines } from "./calculate"
import { getFullFee, getValueFee } from "./fee-schedule"

/** Anlage 2 zu § 13 Abs. 1 Satz 3 RVG, BGBl. 2025 I Nr. 109. */
const officialTable = [
  [500, 51.5], [1000, 93], [1500, 134.5], [2000, 176], [3000, 235.5], [4000, 295], [5000, 354.5],
  [6000, 414], [7000, 473.5], [8000, 533], [9000, 592.5], [10000, 652], [13000, 707], [16000, 762],
  [19000, 817], [22000, 872], [25000, 927], [30000, 1013], [35000, 1099], [40000, 1185],
  [45000, 1271], [50000, 1357], [65000, 1456.5], [80000, 1556], [95000, 1655.5], [110000, 1755],
  [125000, 1854.5], [140000, 1954], [155000, 2053.5], [170000, 2153], [185000, 2252.5],
  [200000, 2352], [230000, 2492], [260000, 2632], [290000, 2772], [320000, 2912], [350000, 3052],
  [380000, 3192], [410000, 3332], [440000, 3472], [470000, 3612], [500000, 3752],
]

const fee = (vv: string, rate: number, value = 10_000_00): InvoiceItem => ({
  type: "value-fee",
  vv,
  rate,
  value,
  note: "",
})

describe("RVG", () => {
  test("matches the official table, with each step starting one cent later", () => {
    officialTable.forEach(([value, amount], index) => {
      expect(getFullFee(value * 100)).toBe(amount * 100)
      const next = officialTable[index + 1]
      if (next) expect(getFullFee(value * 100 + 1)).toBe(next[1] * 100)
    })
    // Above the printed table, each started 50,000 € add 175 €.
    expect(getFullFee(500_000_01)).toBe(3927_00)
    expect(getFullFee(600_000_00)).toBe(4102_00)
  })

  test("rounds half a cent up and never goes below 15 €", () => {
    expect(getValueFee(500_00, 130)).toBe(66_95)
    expect(getValueFee(1500_00, 75)).toBe(100_88)
    expect(getValueFee(100_00, 10)).toBe(15_00)
  })

  test("adds a postal charge per matter and credits the Geschäftsgebühr", () => {
    const lines = toLines([
      fee("2300", 130),
      { type: "postal" },
      fee("3100", 130),
      { type: "credit", rate: 65, value: 10_000_00, note: "" },
      fee("3104", 120),
      { type: "postal" },
    ])
    expect(lines.map(({ amount }) => amount)).toEqual([847_60, 20_00, 847_60, -423_80, 782_40, 20_00])
    expect(toLines([fee("3309", 30, 500_00), { type: "postal" }])[1].amount).toBe(3_09)
  })

  test("charges copies, trips and absence by the schedule", () => {
    const lines = toLines([
      { type: "copies", pages: 60 },
      { type: "distance", km: 100 },
      { type: "absence", duration: "medium" },
    ])
    expect(lines.map(({ amount }) => amount)).toEqual([26_50, 42_00, 50_00])
  })

  test("accepts only rates and amounts the schedule allows", () => {
    const isValid = (item: InvoiceItem) => itemSchema.safeParse(item).success
    expect(isValid(fee("2300", 250))).toBe(true)
    expect(isValid(fee("2300", 251))).toBe(false)
    expect(isValid(fee("3100", 140))).toBe(false)
    expect(isValid(fee("9999", 100))).toBe(false)
    expect(isValid({ type: "frame-fee", vv: "4100", amount: 432_00, note: "" })).toBe(true)
    expect(isValid({ type: "frame-fee", vv: "4100", amount: 432_01, note: "" })).toBe(false)
    expect(isValid({ type: "credit", value: 100, rate: 76, note: "" })).toBe(false)
  })
})

describe("invoice", () => {
  test("adds VAT to fees, but not to court fees, and deducts advances", () => {
    const result = calculateInvoice({
      items: [
        fee("3100", 130),
        { type: "custom", label: "Gerichtskosten", amount: 798_00, taxable: false },
      ],
      times: [],
      vatRate: 19,
      deductions: [
        { invoiceId: "a", number: "2026-0001", issuedOn: "2026-12-01", ...splitReceived(595_00, { vat: 95_00, gross: 595_00 }) },
      ],
    })
    expect(result).toMatchObject({ taxableNet: 847_60, untaxedNet: 798_00, vat: 161_04, gross: 1806_64 })
    expect(result.deductions[0]).toMatchObject({ net: 500_00, vat: 95_00 })
    expect(result.due).toBe(1211_64)
  })

  test("bills time by started intervals", () => {
    expect(roundUp(61, 6)).toBe(66)
    expect(roundUp(60, 6)).toBe(60)
    expect(getTimeAmount(66, 250_00)).toBe(275_00)
    expect(getTimeAmount(1, 250_00)).toBe(4_17)
  })
})

test("IBANs are checked", () => {
  expect(isIban("DE89370400440532013000")).toBe(true)
  expect(isIban("DE89370400440532013001")).toBe(false)
  expect(isIban("DE8937040044053201300")).toBe(false)
  expect(isIban("AT611904300234573201")).toBe(true)
})
