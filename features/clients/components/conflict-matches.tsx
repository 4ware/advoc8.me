import { Badge } from "@/components/ui/badge"
import { TextLink } from "@/components/text-link"
import type { ConflictMatch, NameRole } from "@/features/clients/types/client"

const roleLabels: Record<NameRole, string> = {
  client: "Mandant",
  contact: "Kontakt",
  opponent: "Gegenseite",
}

/** Names that match, with the client they belong to. */
export function ConflictMatches({ matches }: { matches: ConflictMatch[] }) {
  return (
    <ul className="rounded-md border">
      {matches.map((match, index) => (
        <li key={index} className="border-t px-4 py-3 text-sm first:border-t-0">
          <p className="flex flex-wrap items-center gap-2 font-medium">
            {match.matchedName}
            <Badge variant={match.critical ? "destructive" : "outline"}>
              {match.critical ? "Möglicher Konflikt" : "Schon bekannt"}
            </Badge>
            {match.exact ? null : <Badge variant="outline">Ähnlicher Name</Badge>}
          </p>
          <p className="mt-1 text-muted-foreground">
            Gesucht: {match.searchedName} ({roleLabels[match.searchedAs]}) · Gefunden als{" "}
            {roleLabels[match.matchedAs]} bei{" "}
            <TextLink href={`/clients/${match.clientId}`}>
              {match.clientName} (Nr. {match.clientNumber})
            </TextLink>
          </p>
        </li>
      ))}
    </ul>
  )
}
