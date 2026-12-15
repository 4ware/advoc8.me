import type { Rates, Terms } from "@/features/billing/types/billing"
import { memberPositions, positionLabels } from "@/features/team/types/team"
import { formatMoney } from "@/lib/money"

type Party = { name: string; street: string; postalCode: string; city: string }

const describe = ({ name, street, postalCode, city }: Party) =>
  [name, street, `${postalCode} ${city}`.trim()].filter(Boolean).join(", ")

function describeRates(hourlyRate: number, rates: Rates) {
  if (hourlyRate) return `Der Stundensatz beträgt ${formatMoney(hourlyRate)}.`
  const parts = memberPositions.flatMap((position) => {
    const rate = rates[position]
    return rate === null ? [] : [`${positionLabels[position]} ${formatMoney(rate)}`]
  })
  return `Der Stundensatz richtet sich danach, wer tätig wird: ${parts.join(", ")}.`
}

function describeFee({ model, hourlyRate, increment, flatFee }: Terms, rates: Rates) {
  if (model === "hourly") {
    const unit = increment === 1 ? "je angefangene Minute" : `je angefangene ${increment} Minuten`
    return `Die Kanzlei erhält für ihre Tätigkeit anstelle der gesetzlichen Vergütung ein Honorar nach Zeitaufwand. ${describeRates(hourlyRate, rates)} Abgerechnet wird ${unit}. Die Kanzlei zeichnet die Tätigkeiten mit Datum, Dauer und Inhalt auf und legt die Aufstellung der Rechnung bei.`
  }
  if (model === "flat") {
    return `Die Kanzlei erhält für ihre Tätigkeit anstelle der gesetzlichen Vergütung eine Pauschale von ${formatMoney(flatFee)}.`
  }
  return "Die Kanzlei erhält für ihre Tätigkeit die Vergütung nach dem Rechtsanwaltsvergütungsgesetz (RVG). Die Gebühren richten sich, soweit gesetzlich vorgesehen, nach dem Gegenstandswert."
}

/** Text with the contents § 3a RVG asks for; a lawyer has to check it. */
export function writeAgreement({
  terms,
  rates,
  kanzlei,
  client,
  caseTitle,
  caseReference,
}: {
  terms: Terms
  /** Those that apply in the case. */
  rates: Rates
  kanzlei: Party
  client: Party
  caseTitle: string
  caseReference: string
}) {
  return `# Vergütungsvereinbarung
zwischen
${describe(client)} (Mandant)
und
${describe(kanzlei)} (Kanzlei)
in der Angelegenheit ${caseTitle}, Aktenzeichen ${caseReference}

# 1. Vergütung
${describeFee(terms, rates)}${
    terms.model === "rvg"
      ? ""
      : "\nFür die Tätigkeit in gerichtlichen Verfahren schuldet der Mandant mindestens die gesetzliche Vergütung."
  }

# 2. Auslagen und Umsatzsteuer
Auslagen werden nach Teil 7 des Vergütungsverzeichnisses zum RVG zusätzlich berechnet. Soweit Umsatzsteuer anfällt, kommt sie in gesetzlicher Höhe hinzu.

# 3. Vorschuss
Die Kanzlei darf einen angemessenen Vorschuss verlangen.

# 4. Hinweise
- Die gegnerische Partei, ein Verfahrensbeteiligter oder die Staatskasse muss im Fall der Kostenerstattung regelmäßig nicht mehr als die gesetzliche Vergütung erstatten.
- Auch eine Rechtsschutzversicherung übernimmt in der Regel nur die gesetzliche Vergütung.
- Die vereinbarte Vergütung kann höher sein als die gesetzliche.
${terms.note ? `\n# 5. Weitere Absprachen\n${terms.note}\n` : ""}

Ort, Datum: ______________________________


Mandant: ______________________________


Kanzlei: ______________________________`
}
