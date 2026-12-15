/**
 * Fees of the German Lawyers' Remuneration Act (RVG) as of 1 June 2025.
 * Mandates taken on before that day are billed by the older table (§ 60 RVG),
 * which is not included.
 */
export const FEE_SCHEDULE_SINCE = "2025-06-01"

/** § 22 Abs. 2 RVG, in cents. */
export const MAX_DISPUTE_VALUE = 30_000_000_00
const MIN_FEE = 15_00

/** § 13 Abs. 1 RVG: up to a value, each started step adds an amount; in euros. */
const steps = [
  { upTo: 2_000, step: 500, add: 41.5 },
  { upTo: 10_000, step: 1_000, add: 59.5 },
  { upTo: 25_000, step: 3_000, add: 55 },
  { upTo: 50_000, step: 5_000, add: 86 },
  { upTo: 200_000, step: 15_000, add: 99.5 },
  { upTo: 500_000, step: 30_000, add: 140 },
  { upTo: Infinity, step: 50_000, add: 175 },
]

/** The full fee (1,0) for a value, both in cents. */
export function getFullFee(value: number) {
  let fee = 51_50
  let from = 500_00
  for (const { upTo, step, add } of steps) {
    if (value <= from) break
    const to = Math.min(value, upTo * 100)
    fee += Math.ceil((to - from) / (step * 100)) * add * 100
    from = upTo * 100
  }
  return fee
}

/** `rate` is in hundredths: 130 for 1,3. Half a cent is rounded up (§ 2 Abs. 2 RVG). */
export const getValueFee = (value: number, rate: number) =>
  Math.max(Math.floor((getFullFee(value) * rate + 50) / 100), MIN_FEE)

type ValueFee = { vv: string; label: string; rate: number; min?: number; max?: number }
type FrameFee = { vv: string; label: string; min: number; max: number }

/** Fees by value; rates in hundredths. Without a range, the rate is fixed. */
export const valueFees: ValueFee[] = [
  { vv: "1000", label: "Einigungsgebühr", rate: 150 },
  { vv: "1002", label: "Erledigungsgebühr", rate: 150 },
  { vv: "1003", label: "Einigungsgebühr, gerichtliches Verfahren anhängig", rate: 100 },
  { vv: "1004", label: "Einigungsgebühr, Berufung oder Revision anhängig", rate: 130 },
  { vv: "1008", label: "Erhöhung für mehrere Auftraggeber", rate: 30, min: 30, max: 200 },
  { vv: "2100", label: "Prüfung der Erfolgsaussicht eines Rechtsmittels", rate: 75, min: 50, max: 100 },
  { vv: "2300", label: "Geschäftsgebühr", rate: 130, min: 50, max: 250 },
  { vv: "2301", label: "Geschäftsgebühr, Schreiben einfacher Art", rate: 30 },
  { vv: "3100", label: "Verfahrensgebühr", rate: 130 },
  { vv: "3101", label: "Verfahrensgebühr, vorzeitige Beendigung", rate: 80 },
  { vv: "3104", label: "Terminsgebühr", rate: 120 },
  { vv: "3105", label: "Terminsgebühr, Versäumnisurteil", rate: 50 },
  { vv: "3200", label: "Verfahrensgebühr, Berufung", rate: 160 },
  { vv: "3201", label: "Verfahrensgebühr, Berufung, vorzeitige Beendigung", rate: 110 },
  { vv: "3202", label: "Terminsgebühr, Berufung", rate: 120 },
  { vv: "3203", label: "Terminsgebühr, Berufung, Versäumnisurteil", rate: 50 },
  { vv: "3305", label: "Verfahrensgebühr, Mahnverfahren, Antragsteller", rate: 100 },
  { vv: "3306", label: "Mahnverfahren, vorzeitige Beendigung", rate: 50 },
  { vv: "3307", label: "Verfahrensgebühr, Mahnverfahren, Antragsgegner", rate: 50 },
  { vv: "3308", label: "Verfahrensgebühr, Vollstreckungsbescheid", rate: 50 },
  { vv: "3309", label: "Verfahrensgebühr, Zwangsvollstreckung", rate: 30 },
  { vv: "3310", label: "Terminsgebühr, Zwangsvollstreckung", rate: 30 },
]

/** Fees chosen within a range, for lawyers chosen by the client; in cents. */
export const frameFees: FrameFee[] = [
  { vv: "2302", label: "Geschäftsgebühr, sozialrechtliche Angelegenheit", min: 65_00, max: 837_00 },
  { vv: "4100", label: "Grundgebühr, Strafsache", min: 48_00, max: 432_00 },
  { vv: "4104", label: "Verfahrensgebühr, Ermittlungsverfahren", min: 48_00, max: 348_00 },
  { vv: "4106", label: "Verfahrensgebühr, Strafsache vor dem Amtsgericht", min: 48_00, max: 348_00 },
  { vv: "4108", label: "Terminsgebühr je Hauptverhandlungstag, Amtsgericht", min: 84_00, max: 576_00 },
  { vv: "5100", label: "Grundgebühr, Bußgeldsache", min: 36_00, max: 204_00 },
  { vv: "5103", label: "Verfahrensgebühr, Verwaltungsbehörde, Geldbuße 80 bis 5.000 €", min: 36_00, max: 348_00 },
  { vv: "5104", label: "Terminsgebühr, Verwaltungsbehörde, Geldbuße 80 bis 5.000 €", min: 36_00, max: 348_00 },
  { vv: "5109", label: "Verfahrensgebühr, Amtsgericht, Geldbuße 80 bis 5.000 €", min: 36_00, max: 348_00 },
  { vv: "5110", label: "Terminsgebühr je Hauptverhandlungstag, Geldbuße 80 bis 5.000 €", min: 48_00, max: 564_00 },
]

export const findValueFee = (vv: string) => valueFees.find((fee) => fee.vv === vv)
export const findFrameFee = (vv: string) => frameFees.find((fee) => fee.vv === vv)

/** Usual for an average case. */
export const getMiddleFee = ({ min, max }: FrameFee) => (min + max) / 2
