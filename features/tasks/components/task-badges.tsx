import { Badge } from "@/components/ui/badge"
import { getToday } from "@/features/clients/lib/retention"
import { isOverdue } from "@/features/tasks/lib/group-tasks"
import { taskKindLabels, taskStatusLabels, type Task } from "@/features/tasks/types/task"

/** Kind and everything that needs attention. */
export function TaskBadges({ task }: { task: Task }) {
  return (
    <>
      <Badge variant={task.kind === "deadline" ? "secondary" : "outline"}>
        {taskKindLabels[task.kind]}
      </Badge>
      {isOverdue(task, getToday()) ? <Badge variant="destructive">Überfällig</Badge> : null}
      {task.status === "open" && task.kind === "deadline" && !task.verifiedAt ? (
        <Badge variant="destructive">Ungeprüft</Badge>
      ) : null}
      {task.status === "open" ? null : (
        <Badge variant="outline">{taskStatusLabels[task.status]}</Badge>
      )}
    </>
  )
}
