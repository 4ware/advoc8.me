import type { Task } from "@/features/tasks/types/task"
import { addDays } from "@/lib/day"

export const isOverdue = ({ status, kind, dueOn }: Task, today: string) =>
  status === "open" && kind !== "appointment" && dueOn < today

/** Splits open items by urgency and leaves out empty groups. */
export function groupTasks(tasks: Task[], today: string) {
  const nextWeek = addDays(today, 7)
  return [
    { title: "Überfällig", tasks: tasks.filter((task) => isOverdue(task, today)) },
    { title: "Heute", tasks: tasks.filter(({ dueOn }) => dueOn === today) },
    {
      title: "Nächste sieben Tage",
      tasks: tasks.filter(({ dueOn }) => dueOn > today && dueOn <= nextWeek),
    },
    { title: "Später", tasks: tasks.filter(({ dueOn }) => dueOn > nextWeek) },
    {
      title: "Vergangene Termine",
      tasks: tasks.filter(({ dueOn, kind }) => dueOn < today && kind === "appointment"),
    },
  ].filter((group) => group.tasks.length)
}
