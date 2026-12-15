import type {
  LandingFaq,
  LandingFeature,
  PreviewAppointment,
  PreviewCase,
  PreviewStat,
} from "@/features/landing/types/landing"

export const heroBadges = ["Offen statt abhängig", "Für Kanzleien gedacht"]

export const previewStats: PreviewStat[] = [
  { label: "Aktive Akten", value: "24", hint: "Alles an einem Ort" },
  { label: "Offene Aufgaben", value: "08", hint: "3 für heute" },
  { label: "Anstehende Fristen", value: "03", hint: "In den nächsten 7 Tagen" },
]

export const previewCases: PreviewCase[] = [
  {
    title: "Müller ./. Schmidt",
    reference: "2026 / 0042 · Zivilrecht",
    status: "In Bearbeitung",
    edited: "Vor 12 Min.",
    initials: "MS",
  },
  {
    title: "Weber – Vertragsprüfung",
    reference: "2026 / 0039 · Vertragsrecht",
    status: "In Bearbeitung",
    edited: "Vor 1 Std.",
    initials: "LW",
  },
  {
    title: "Hoffmann – Arbeitsrecht",
    reference: "2026 / 0035 · Arbeitsrecht",
    status: "Wartet auf Antwort",
    edited: "Vor 2 Std.",
    initials: "TH",
  },
]

export const previewAppointments: PreviewAppointment[] = [
  {
    time: "10:00",
    title: "Besprechung mit Frau Müller",
    context: "Mandantengespräch · 30 Min.",
    kind: "Termin",
  },
  {
    time: "14:00",
    title: "Schriftsatz einreichen",
    context: "Müller ./. Schmidt · 2026 / 0042",
    kind: "Frist",
  },
]

export const previewNav = ["Übersicht", "Akten", "Mandanten", "Kalender", "Dokumente"]

export const landingValues: string[] = [
  "100 % Open Source",
  "Transparenz statt Blackbox",
  "Ihre Daten. Ihre Kontrolle.",
  "Gemeinsam weitergedacht",
]

export const landingFeatures: LandingFeature[] = [
  {
    id: "akten",
    eyebrow: "Digitale Akten",
    title: "Alles in einer Akte.",
    description:
      "Mandate, Dokumente und Korrespondenz. Zusammen an einem Ort, statt verteilt in Ihrem Arbeitsalltag.",
  },
  {
    id: "fristen",
    eyebrow: "Fristen & Aufgaben",
    title: "Den nächsten Schritt im Blick.",
    description:
      "Fristen, Termine und Aufgaben übersichtlich organisieren. Damit das Wesentliche nicht untergeht.",
  },
  {
    id: "zusammenarbeit",
    eyebrow: "Zusammenarbeit",
    title: "Ein Team. Ein Wissensstand.",
    description:
      "Gemeinsam an Mandaten arbeiten und Informationen teilen. Ohne lange Wege und doppelte Arbeit.",
  },
]

export const advoc8Principles = `// Für eine neue Art zu arbeiten.

const advoc8 = {
  openSource: true,
  transparenz: "von Anfang an",
  fokus: "Ihre Mandanten",
  zukunft: "gemeinsam"
}

// Weniger Grenzen. Mehr Möglichkeiten.`

export const landingFaqs: LandingFaq[] = [
  {
    question: "Was ist advoc8.me?",
    answer:
      "advoc8.me ist ein Open-Source-SaaS für Rechtsanwaltskanzleien. Die Idee: eine offene, übersichtliche Software, die die tägliche Kanzleiarbeit an einem Ort zusammenführt.",
  },
  {
    question: "Was bedeutet Open Source für meine Kanzlei?",
    answer:
      "Open Source bedeutet, dass der Quellcode öffentlich einsehbar ist. Das schafft Transparenz und ermöglicht es, die Software gemeinsam weiterzuentwickeln. Informationen zur konkreten Lizenz werden hier ergänzt.",
  },
  {
    question: "Kann ich die Software schon ausprobieren?",
    answer:
      "Über „Demo entdecken“ können Sie die illustrative Produktvorschau auf dieser Seite erkunden. Sie verwendet ausschließlich Beispieldaten und ist noch keine verbundene Kanzleianwendung.",
  },
  {
    question: "Ist ein eigener Betrieb möglich?",
    answer:
      "Eigener Betrieb ist eine mögliche Perspektive für offene Kanzleisoftware. Die tatsächlich verfügbaren Hosting-Optionen und technischen Voraussetzungen werden hier ergänzt, sobald sie feststehen.",
  },
]
