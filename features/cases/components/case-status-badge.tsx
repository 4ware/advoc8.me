import { Badge } from "@/components/ui/badge"
import { caseStatusLabels, type CaseStatus } from "@/features/cases/types/case"

export function CaseStatusBadge({ status }: { status: CaseStatus }) {
  return (
    <Badge variant={status === "open" ? "secondary" : "outline"}>{caseStatusLabels[status]}</Badge>
  )
}
