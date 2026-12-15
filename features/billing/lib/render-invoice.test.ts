import { expect, test } from "bun:test"
import type { InvoiceItem } from "@/features/billing/types/billing"
import { readPdf } from "@/tests/pdf"
import { calculateInvoice } from "./calculate"
import { renderInvoice, type PrintedInvoice } from "./render-invoice"

const items: InvoiceItem[] = [
  { type: "value-fee", vv: "3100", value: 10_000_00, rate: 130, note: "" },
  { type: "custom", label: "Gerichtskosten", amount: 798_00, taxable: false },
]
const deductions = [
  { invoiceId: "a", number: "2026-0001", issuedOn: "2026-11-02", net: 500_00, vat: 95_00, gross: 595_00 },
]
const print = (more: Partial<PrintedInvoice> = {}, isSmallBusiness = false) =>
  renderInvoice({
    kind: "final",
    number: "2026-0007",
    issuedOn: "2026-12-15",
    dueOn: "2026-12-29",
    serviceFrom: "2026-10-01",
    serviceTo: "2026-12-10",
    introduction: "",
    snapshot: {
      sender: {
        name: "Kanzlei Westend",
        street: "Bockenheimer Landstraße 10",
        postalCode: "60323",
        city: "Frankfurt am Main",
        taxNumber: "DE123456789",
        isSmallBusiness,
        accountHolder: "",
        iban: "DE89370400440532013000",
        bankName: "",
      },
      recipient: {
        name: "Łukasz Schmidt",
        street: "Parkweg 3",
        postalCode: "60323",
        city: "Frankfurt am Main",
        country: "",
      },
      caseReference: "12/26",
      caseTitle: "Schmidt ./. Nordbau",
      calculation: calculateInvoice({
        items,
        times: [],
        vatRate: isSmallBusiness ? 0 : 19,
        deductions: isSmallBusiness ? [] : deductions,
      }),
      cancels: null,
    },
    ...more,
  })

test("states everything § 10 RVG and § 14 UStG ask for", async () => {
  const [page] = await readPdf(await print())
  for (const text of [
    "Kanzlei Westend, Bockenheimer Landstraße 10, 60323 Frankfurt am Main",
    "Łukasz Schmidt",
    "Parkweg 3",
    "DE123456789",
    "Schlussrechnung 2026-0007",
    "15.12.2026",
    "Leistungszeitraum: 01.10.2026 bis 10.12.2026",
    "3100",
    "Verfahrensgebühr",
    "1,3 aus 10.000,00 € Gegenstandswert",
    "19 % Umsatzsteuer",
    "161,04 €",
    "Vorschuss 2026-0001 vom 02.11.2026, darin 95,00 € USt.",
    "1.211,64 € bis zum 29.12.2026",
    "DE89 3704 0044 0532 0130 00",
    "Seite 1 von 1",
  ]) {
    expect(page).toContain(text)
  }
})

test("small businesses state their exemption instead of VAT", async () => {
  const [page] = await readPdf(await print({}, true))
  expect(page).toContain("nach § 19 UStG")
  expect(page).not.toContain("% Umsatzsteuer")
})
