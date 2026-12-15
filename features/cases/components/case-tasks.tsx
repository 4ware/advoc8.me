"use client"

import type { CaseDetail } from "@/features/cases/types/case"
import { TaskPanels } from "@/features/tasks/components/task-panels"

export function CaseTasks({ item }: { item: CaseDetail }) {
  return (
    <TaskPanels
      query={{ caseId: item.id }}
      newHref={item.status === "closed" ? undefined : `/tasks/new?case=${item.id}`}
    />
  )
}
