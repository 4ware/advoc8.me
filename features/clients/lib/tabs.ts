export const clientTabs = [
  { id: "data", label: "Stammdaten" },
  { id: "contacts", label: "Kontakte" },
  { id: "history", label: "Kommunikation" },
  { id: "cases", label: "Akten" },
  { id: "tasks", label: "Fristen" },
  { id: "times", label: "Zeiten" },
  { id: "rates", label: "Stundensätze" },
  { id: "documents", label: "Dokumente" },
  { id: "conflicts", label: "Konfliktprüfung" },
  { id: "portal", label: "Portal" },
  { id: "versions", label: "Änderungen" },
  { id: "privacy", label: "Datenschutz" },
] as const
export type ClientTab = (typeof clientTabs)[number]["id"]

/** The tab from the address; the first one for anything unknown. */
export const getClientTab = (value: unknown): ClientTab =>
  clientTabs.find(({ id }) => id === value)?.id ?? "data"
