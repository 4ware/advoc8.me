"use client"

import type { ClientDetail } from "@/features/clients/types/client"
import { TaskPanels } from "@/features/tasks/components/task-panels"

export function ClientTasks({ client }: { client: ClientDetail }) {
  return <TaskPanels query={{ clientId: client.id }} newHref={`/tasks/new?client=${client.id}`} />
}
