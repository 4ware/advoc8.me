import { PlusIcon } from "lucide-react"
import Link from "next/link"
import { PageHeading } from "@/components/page-heading"
import { TabLinks } from "@/components/tab-links"
import { Button } from "@/components/ui/button"
import { DeadlineControl } from "@/features/tasks/components/deadline-control"
import { TaskList } from "@/features/tasks/components/task-list"
import { TeamOverview } from "@/features/tasks/components/team-overview"
import { taskViews, type TaskView } from "@/features/tasks/lib/views"

const tabs = taskViews.map((view) => ({
  ...view,
  href: view.id === "list" ? "/tasks" : `/tasks?view=${view.id}`,
}))

export function Tasks({
  view,
  currentUserId,
  assignee,
}: {
  view: TaskView
  currentUserId: string
  /** Whose items to show first; the user's own by default. */
  assignee?: string
}) {
  const initialAssignee = assignee ?? currentUserId
  return (
    <>
      <PageHeading
        title="Fristen und Aufgaben"
        description="Was wann zu tun ist, und wer es übernimmt."
      >
        <Button className="h-10 px-4" render={<Link href="/tasks/new" />}>
          <PlusIcon />
          Eintrag anlegen
        </Button>
      </PageHeading>
      <TabLinks label="Ansichten" tabs={tabs} activeId={view} />
      <div className="mt-6">
        {view === "team" ? (
          <TeamOverview />
        ) : view === "control" ? (
          <DeadlineControl />
        ) : (
          <TaskList
            key={initialAssignee}
            currentUserId={currentUserId}
            initialAssignee={initialAssignee}
          />
        )}
      </div>
    </>
  )
}
