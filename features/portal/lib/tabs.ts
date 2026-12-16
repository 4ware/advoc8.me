import type { PortalClient } from "@/features/portal/types/portal"

const portalTabs = [
  { id: "overview", label: "Übersicht" },
  { id: "intake", label: "Mandatsaufnahme" },
  { id: "messages", label: "Nachrichten" },
  { id: "documents", label: "Dokumente" },
  { id: "invoices", label: "Rechnungen" },
  { id: "data", label: "Ihre Daten" },
] as const
export type PortalTab = (typeof portalTabs)[number]["id"]

/** The tab from the address; the first one for anything unknown. */
export const getPortalTab = (value: unknown): PortalTab =>
  portalTabs.find(({ id }) => id === value)?.id ?? "overview"

export const portalHref = (clientId: string, tab: PortalTab) =>
  `/portal?client=${encodeURIComponent(clientId)}&tab=${tab}`

export const countUnread = ({ communications }: PortalClient) =>
  communications.filter(({ isUnread }) => isUnread).length

/** The intake only shows up while the Kanzlei waits for it or checks it. */
export function getTabLinks(client: PortalClient) {
  const unread = countUnread(client)
  return portalTabs
    .filter(({ id }) => id !== "intake" || client.intake)
    .map(({ id, label }) => ({
      id,
      label: id === "messages" && unread ? `${label} (${unread} neu)` : label,
      href: portalHref(client.clientId, id),
    }))
}
