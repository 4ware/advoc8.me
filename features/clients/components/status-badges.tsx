import { Badge } from "@/components/ui/badge"
import {
  clientStatusLabels,
  conflictStatusLabels,
  type ClientStatus,
  type ConflictStatus,
} from "@/features/clients/types/client"

export function ClientStatusBadge({ status }: { status: ClientStatus }) {
  return (
    <Badge variant={status === "active" ? "secondary" : "outline"}>
      {clientStatusLabels[status]}
    </Badge>
  )
}

export function ConflictStatusBadge({ status }: { status: ConflictStatus }) {
  return (
    <Badge variant={status === "clear" ? "outline" : "destructive"}>
      {conflictStatusLabels[status]}
    </Badge>
  )
}
