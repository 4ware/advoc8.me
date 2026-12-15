import type { ClientInput } from "@/features/clients/types/client"
import { formatDate } from "@/lib/format-date"

/** Placeholders for templates, in the order they are offered. */
export const placeholders = {
  "mandant.name": "Name des Mandanten",
  "mandant.briefanrede": "Briefanrede (Sehr geehrte …)",
  "mandant.anrede": "Anrede",
  "mandant.vorname": "Vorname",
  "mandant.nachname": "Nachname",
  "mandant.firma": "Firma",
  "mandant.straße": "Straße",
  "mandant.plz": "Postleitzahl",
  "mandant.ort": "Ort",
  "mandant.geburtsdatum": "Geburtsdatum",
  "mandant.nummer": "Mandantennummer",
  gegner: "Gegenseite",
  "akte.zeichen": "Aktenzeichen",
  "akte.bezeichnung": "Bezeichnung der Akte",
  "akte.gericht": "Gericht",
  "akte.gerichtszeichen": "Aktenzeichen des Gerichts",
  "kanzlei.name": "Name der Kanzlei",
  "bearbeiter.name": "Ihr Name",
  datum: "Heutiges Datum",
} as const
export type Placeholder = keyof typeof placeholders

const pattern = /\{\{\s*([^{}]*?)\s*\}\}/g

function getSalutation({ type, salutation, lastName }: ClientInput) {
  if (type === "person" && lastName) {
    if (/^frau\b/i.test(salutation)) return `Sehr geehrte ${salutation} ${lastName},`
    if (/^herr\b/i.test(salutation)) return `Sehr geehrter ${salutation} ${lastName},`
  }
  return "Sehr geehrte Damen und Herren,"
}

export function getPlaceholderValues({
  client,
  legalCase = null,
  organizationName,
  userName,
  today,
}: {
  client: { name: string; number: number; data: ClientInput; opponents: string[] } | null
  legalCase?: {
    reference: string
    title: string
    opponents: string[]
    court: { name: string; reference: string } | null
  } | null
  organizationName: string
  userName: string
  today: string
}): Partial<Record<Placeholder, string>> {
  return {
    ...(client
      ? {
          "mandant.name": client.name,
          "mandant.briefanrede": getSalutation(client.data),
          "mandant.anrede": client.data.salutation,
          "mandant.vorname": client.data.firstName,
          "mandant.nachname": client.data.lastName,
          "mandant.firma": client.data.companyName,
          "mandant.straße": client.data.street,
          "mandant.plz": client.data.postalCode,
          "mandant.ort": client.data.city,
          "mandant.geburtsdatum": client.data.birthDate ? formatDate(client.data.birthDate) : "",
          "mandant.nummer": String(client.number),
          // In a case only its own: the client may have other opponents elsewhere.
          gegner: (legalCase ?? client).opponents.join(", "),
        }
      : {}),
    ...(legalCase
      ? {
          "akte.zeichen": legalCase.reference,
          "akte.bezeichnung": legalCase.title,
          "akte.gericht": legalCase.court?.name ?? "",
          "akte.gerichtszeichen": legalCase.court?.reference ?? "",
        }
      : {}),
    "kanzlei.name": organizationName,
    "bearbeiter.name": userName,
    datum: formatDate(today),
  }
}

/** Placeholders without a value stay, so that nobody overlooks the gap. */
export const fillPlaceholders = (
  content: string,
  values: Partial<Record<string, string>>
) => content.replace(pattern, (match, name: string) => values[name.toLowerCase()] || match)

/** All placeholders in a text, each once. */
export const findPlaceholders = (content: string) => [
  ...new Set([...content.matchAll(pattern)].map(([match]) => match)),
]
