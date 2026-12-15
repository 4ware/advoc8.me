export type LandingFeature = {
  id: string
  eyebrow: string
  title: string
  description: string
}

export type PreviewStat = {
  label: string
  value: string
  hint: string
}

export type PreviewCase = {
  title: string
  reference: string
  status: string
  edited: string
  initials: string
}

export type PreviewAppointment = {
  time: string
  title: string
  context: string
  kind: string
}

export type LandingFaq = {
  question: string
  answer: string
}

/** Areas of the illustrative dashboard that can be opened from its sidebar. */
export type PreviewSection =
  | "Übersicht"
  | "Akten"
  | "Mandanten"
  | "Kalender"
  | "Dokumente"

/** Dialogs that can be opened from the landing page. */
export type LandingDialog = "demo" | "source"
