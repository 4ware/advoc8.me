export const caseTabs = [
  { id: "overview", label: "Überblick" },
  { id: "parties", label: "Beteiligte" },
  { id: "tasks", label: "Fristen und Wiedervorlagen" },
  { id: "documents", label: "Dokumente" },
  { id: "billing", label: "Zeiten und Abrechnung" },
  { id: "notes", label: "Notizen" },
  { id: "history", label: "Verlauf" },
  { id: "versions", label: "Änderungen" },
] as const
export type CaseTab = (typeof caseTabs)[number]["id"]

/** The tab from the address; the first one for anything unknown. */
export const getCaseTab = (value: unknown): CaseTab =>
  caseTabs.find(({ id }) => id === value)?.id ?? "overview"
