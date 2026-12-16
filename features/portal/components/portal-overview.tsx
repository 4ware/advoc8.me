import { Panel, PanelEmpty } from "@/components/panel"
import { TextLink } from "@/components/text-link"
import { CaseStatusBadge } from "@/features/cases/components/case-status-badge"
import { legalAreaLabels } from "@/features/cases/types/case"
import { countUnread, portalHref } from "@/features/portal/lib/tabs"
import type { PortalCase, PortalClient } from "@/features/portal/types/portal"
import { formatDate } from "@/lib/format-date"
import { formatMoney } from "@/lib/money"

/** What the client can do next; nothing if there is nothing. */
function getNextSteps(client: PortalClient) {
  const { clientId, intake, invoices } = client
  const unread = countUnread(client)
  const payable = invoices.filter(({ state }) => state === "open" || state === "overdue")
  const sum = payable.reduce((total, { open }) => total + open, 0)
  return [
    intake?.status === "requested" && {
      text: "Ihre Kanzlei braucht einige Angaben von Ihnen.",
      link: "Mandatsaufnahme ausfüllen",
      href: portalHref(clientId, "intake"),
    },
    unread > 0 && {
      text: unread === 1 ? "Sie haben eine neue Nachricht." : `Sie haben ${unread} neue Nachrichten.`,
      link: "Nachrichten lesen",
      href: portalHref(clientId, "messages"),
    },
    payable.length > 0 && {
      text:
        payable.length === 1
          ? `Eine Rechnung über ${formatMoney(sum)} ist offen.`
          : `${payable.length} Rechnungen über zusammen ${formatMoney(sum)} sind offen.`,
      link: "Rechnungen ansehen",
      href: portalHref(clientId, "invoices"),
    },
  ].filter((step) => step !== false)
}

function CaseRow({ item }: { item: PortalCase }) {
  return (
    <li className="border-t px-5 py-4 text-sm first:border-t-0">
      <p className="flex flex-wrap items-center gap-2 font-medium">
        <span className="min-w-0 break-words">{item.title}</span>
        <CaseStatusBadge status={item.status} />
      </p>
      <p className="mt-0.5 text-xs text-muted-foreground">
        Aktenzeichen {item.reference} · {legalAreaLabels[item.area]}
        {item.responsible ? ` · ${item.responsible}` : ""} ·{" "}
        {item.closedOn
          ? `abgeschlossen am ${formatDate(item.closedOn)}`
          : `seit ${formatDate(item.openedOn)}`}
      </p>
      {item.note ? (
        <div className="mt-3">
          <p className="break-words whitespace-pre-line">{item.note}</p>
          {item.noteAt ? (
            <p className="mt-1 text-xs text-muted-foreground">Stand vom {formatDate(item.noteAt)}</p>
          ) : null}
        </div>
      ) : null}
    </li>
  )
}

export function PortalOverview({ client }: { client: PortalClient }) {
  const steps = getNextSteps(client)
  return (
    <div className="flex flex-col gap-5">
      {steps.length ? (
        <Panel title="Für Sie">
          <ul>
            {steps.map(({ text, link, href }) => (
              <li
                key={href}
                className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 border-t px-5 py-3.5 text-sm first:border-t-0"
              >
                {text}
                <TextLink href={href}>{link}</TextLink>
              </li>
            ))}
          </ul>
        </Panel>
      ) : null}
      <Panel title="Stand Ihrer Angelegenheiten">
        {client.cases.length ? (
          <ul>
            {client.cases.map((item) => (
              <CaseRow key={item.id} item={item} />
            ))}
          </ul>
        ) : (
          <PanelEmpty>
            Ihre Kanzlei hat hier noch nichts eingetragen. Bei Fragen schreiben Sie ihr{" "}
            <TextLink href={portalHref(client.clientId, "messages")}>eine Nachricht</TextLink>.
          </PanelEmpty>
        )}
      </Panel>
    </div>
  )
}
