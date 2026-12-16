import { legalAreaLabels } from "@/features/cases/types/case"
import { clientTypeLabels } from "@/features/clients/types/client"
import type { IntakeData } from "@/features/intake/types/intake"
import { formatDate } from "@/lib/format-date"

/** Only what was filled in. */
export function IntakeAnswers({ data }: { data: IntakeData }) {
  const isCompany = data.type === "company"
  const name = isCompany
    ? data.companyName
    : [data.salutation, data.firstName, data.lastName].filter(Boolean).join(" ")
  const rows: Array<[label: string, value: string, isWide?: boolean]> = [
    ["Anliegen", data.subject],
    ["Rechtsgebiet", data.area === "other" ? "Nicht angegeben" : legalAreaLabels[data.area]],
    ["Schilderung", data.description, true],
    ["Gegenseite", data.opponents, true],
    ["Fristen und Termine", data.deadlines, true],
    ["Rechtsschutzversicherung", data.insurance, true],
    [clientTypeLabels[data.type], name],
    ["Registernummer", isCompany ? data.registerNumber : ""],
    ["Geburtsdatum", !isCompany && data.birthDate ? formatDate(data.birthDate) : ""],
    ["Steuernummer oder USt-IdNr.", data.taxId],
    ["E-Mail", data.email],
    ["Telefon", data.phone],
    [
      "Adresse",
      [data.street, `${data.postalCode} ${data.city}`.trim(), data.country]
        .filter(Boolean)
        .join(", "),
    ],
    ["Einwilligung in E-Mail-Kontakt", data.emailConsent ? "Ja" : "Nein"],
  ]
  return (
    <dl className="grid gap-4 p-5 text-sm sm:grid-cols-2">
      {rows.map(([label, value, isWide]) =>
        value ? (
          <div key={label} className={isWide ? "min-w-0 sm:col-span-2" : "min-w-0"}>
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="mt-0.5 break-words whitespace-pre-line">{value}</dd>
          </div>
        ) : null
      )}
    </dl>
  )
}
