"use client"

import { FormMessage } from "@/components/form/form-message"
import { Panel, PanelEmpty } from "@/components/panel"
import { TextLink } from "@/components/text-link"
import { Button } from "@/components/ui/button"
import { useVersions } from "@/features/versions/hooks/use-versions"
import {
  versionActionLabels,
  versionedEntityLabels,
  versionFieldLabels,
  type Version,
  type VersionedEntity,
  type VersionQuery,
} from "@/features/versions/types/version"
import { formatDateTime } from "@/lib/format-date"

const paths: Record<VersionedEntity, string> = {
  client: "/clients",
  case: "/cases",
  document: "/documents",
  task: "/tasks",
}

function Value({ children }: { children: string | null }) {
  return (
    <td className="w-2/5 px-2 py-2 align-top break-words whitespace-pre-line">
      {children ?? <span className="text-muted-foreground">Leer</span>}
    </td>
  )
}

function Changes({ version: { action, changes } }: { version: Version }) {
  const showsBefore = action !== "created"
  const showsAfter = action !== "deleted"
  return (
    // A new or deleted record lists everything, so it only opens on demand.
    <details open={action === "updated"} className="mt-2">
      <summary className="w-fit cursor-pointer rounded-sm text-muted-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
        Werte
      </summary>
      <table className="mt-2 w-full table-fixed text-left">
        <thead className="text-xs text-muted-foreground">
          <tr>
            <th className="py-1 pr-2 font-medium">Feld</th>
            {showsBefore ? <th className="w-2/5 px-2 py-1 font-medium">Vorher</th> : null}
            {showsAfter ? <th className="w-2/5 px-2 py-1 font-medium">Nachher</th> : null}
          </tr>
        </thead>
        <tbody>
          {changes.map(({ field, before, after }) => (
            <tr key={field} className="border-t">
              <th scope="row" className="py-2 pr-2 align-top font-medium break-words hyphens-auto">
                {versionFieldLabels[field]}
              </th>
              {showsBefore ? <Value>{before}</Value> : null}
              {showsAfter ? <Value>{after}</Value> : null}
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  )
}

function RecordName({ version: { entity, entityId, title, isDeleted } }: { version: Version }) {
  return (
    <>
      {versionedEntityLabels[entity]}{" "}
      {isDeleted ? title : <TextLink href={`${paths[entity]}/${entityId}`}>{title}</TextLink>}
      {" · "}
    </>
  )
}

/** Who changed what and when. Without an `entityId` each entry names its record. */
export function VersionList(query: Omit<VersionQuery, "before">) {
  const { data, error, hasNextPage, isFetchingNextPage, fetchNextPage } = useVersions(query)
  const versions = data?.pages.flatMap((page) => page.versions)
  return (
    <Panel title="Änderungen">
      {error ? (
        <div className="p-5">
          <FormMessage>{error.message}</FormMessage>
        </div>
      ) : null}
      {versions?.length ? (
        <ol aria-label="Änderungen">
          {versions.map((version) => (
            <li key={version.id} className="border-t px-5 py-3 text-sm first:border-t-0">
              <p className="flex flex-wrap justify-between gap-x-4">
                <span className="min-w-0 break-words">
                  {query.entityId ? null : <RecordName version={version} />}
                  <span className="font-medium">
                    Version {version.number}: {versionActionLabels[version.action]}
                  </span>
                </span>
                <span className="text-muted-foreground">
                  {version.userName} · {formatDateTime(version.createdAt)}
                </span>
              </p>
              <Changes version={version} />
            </li>
          ))}
        </ol>
      ) : versions ? (
        <PanelEmpty>Noch keine Änderungen aufgezeichnet.</PanelEmpty>
      ) : error ? null : (
        <PanelEmpty>Änderungen werden geladen …</PanelEmpty>
      )}
      {hasNextPage ? (
        <div className="border-t p-4">
          <Button
            variant="outline"
            disabled={isFetchingNextPage}
            onClick={() => void fetchNextPage()}
          >
            Ältere Änderungen laden
          </Button>
        </div>
      ) : null}
    </Panel>
  )
}
