import type {
  LandingFaq,
  LandingFeature,
  PreviewAppointment,
  PreviewCase,
  PreviewSection,
  PreviewStat,
} from "@/features/landing/types/landing"

export const projectUrl = "https://github.com/4ware/advoc8.me"

/** Of the software, as in `LICENSE`. */
export const license = {
  name: "AGPL-3.0",
  url: "https://www.gnu.org/licenses/agpl-3.0.html",
}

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

export const previewNav: PreviewSection[] = [
  "Übersicht",
  "Akten",
  "Mandanten",
  "Kalender",
  "Dokumente",
]

export const previewClients = ["Anna Müller", "Lukas Weber", "Thomas Hoffmann"]

export const previewDocuments = [
  "Schriftsatz – Müller ./. Schmidt.pdf",
  "Vertragsentwurf – Weber.pdf",
  "Vollmacht – Hoffmann.pdf",
]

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

export type CodeToken = {
  text: string
  className: string
}

const comment =
  "text-[10px] text-[color-mix(in_srgb,var(--secondary-foreground)_65%,var(--navy-foreground))] max-[1100px]:text-[8px]"
const keyword = "text-accent"
const plain = "text-navy-foreground"
const value = "text-secondary-foreground"

/** Syntax-highlighted lines of the principles code block. */
export const advoc8PrinciplesLines: CodeToken[][] = [
  [{ text: "// Für eine neue Art zu arbeiten.", className: comment }],
  [
    { text: "const ", className: keyword },
    { text: "advoc8", className: plain },
    { text: " = {", className: plain },
  ],
  [
    { text: "   openSource", className: plain },
    { text: ": ", className: plain },
    { text: "true", className: value },
    { text: ",", className: plain },
  ],
  [
    { text: "   transparenz", className: plain },
    { text: ": ", className: plain },
    { text: '"von Anfang an"', className: value },
    { text: ",", className: plain },
  ],
  [
    { text: "   fokus", className: plain },
    { text: ": ", className: plain },
    { text: '"Ihre Mandanten"', className: value },
    { text: ",", className: plain },
  ],
  [
    { text: "   zukunft", className: plain },
    { text: ": ", className: plain },
    { text: '"gemeinsam"', className: value },
  ],
  [{ text: "};", className: plain }],
  [{ text: "// Weniger Grenzen. Mehr Möglichkeiten.", className: comment }],
]

export const landingFaqs: LandingFaq[] = [
  {
    question: "Was ist advoc8.me?",
    answer:
      "advoc8.me ist ein Open-Source-SaaS für Rechtsanwaltskanzleien. Die Idee: eine offene, übersichtliche Software, die die tägliche Kanzleiarbeit an einem Ort zusammenführt.",
  },
  {
    question: "Was bedeutet Open Source für meine Kanzlei?",
    answer:
      "Open Source bedeutet, dass der Quellcode öffentlich einsehbar ist. Das schafft Transparenz und ermöglicht es, die Software gemeinsam weiterzuentwickeln. advoc8.me steht unter der GNU Affero General Public License, Version 3 (AGPL-3.0): Sie dürfen die Software unter ihren Bedingungen nutzen, verändern und weitergeben. Wer eine veränderte Fassung über das Internet anbietet, muss deren Nutzern auch den Quellcode anbieten.",
  },
  {
    question: "Kann ich die Software schon ausprobieren?",
    answer:
      "Ja. Über „Kanzlei registrieren“ legen Sie ein Konto für Ihre Kanzlei an und gelangen in Ihr Dashboard. Dort verwalten Sie Mandanten, Akten, Fristen und Dokumente, erfassen Zeiten und schreiben Rechnungen.",
  },
  {
    question: "Ist ein eigener Betrieb möglich?",
    answer:
      "Eigener Betrieb ist eine mögliche Perspektive für offene Kanzleisoftware. Die tatsächlich verfügbaren Hosting-Optionen und technischen Voraussetzungen werden hier ergänzt, sobald sie feststehen.",
  },
]
