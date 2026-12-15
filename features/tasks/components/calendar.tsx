"use client"

import * as React from "react"
import { ChevronLeftIcon, ChevronRightIcon, PlusIcon } from "lucide-react"
import Link from "next/link"
import { FormMessage } from "@/components/form/form-message"
import { PageHeading } from "@/components/page-heading"
import { Button } from "@/components/ui/button"
import { getToday } from "@/features/clients/lib/retention"
import { AssigneeFilter } from "@/features/tasks/components/assignee-filter"
import { useTasks } from "@/features/tasks/hooks/use-tasks"
import { getMonthDays, moveMonth } from "@/features/tasks/lib/calendar"
import { isOverdue } from "@/features/tasks/lib/group-tasks"
import { getHoliday } from "@/features/tasks/lib/holidays"
import { getTaskErrorMessage } from "@/features/tasks/lib/task-error"
import { taskKindLabels, type Task } from "@/features/tasks/types/task"
import { formatDate } from "@/lib/format-date"
import { cn } from "@/lib/utils"

const weekdays = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"]
const monthFormat = new Intl.DateTimeFormat("de-DE", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
})

function Entry({ task, today }: { task: Task; today: string }) {
  const isDone = task.status !== "open"
  return (
    <li>
      <Link
        href={`/tasks/${task.id}`}
        title={`${taskKindLabels[task.kind]}: ${task.title}${task.assignee ? ` (${task.assignee})` : ""}`}
        className={cn(
          "block truncate rounded-sm border-l-2 bg-muted/60 px-1.5 py-1 text-xs outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50",
          task.kind === "deadline" ? "border-primary font-medium" : "border-border",
          isOverdue(task, today) && "border-destructive bg-destructive/10 text-destructive",
          isDone && "text-muted-foreground line-through"
        )}
      >
        {task.dueTime ? `${task.dueTime} ` : ""}
        {task.title}
      </Link>
    </li>
  )
}

/** A month of the whole Kanzlei. On phones only the days with entries. */
export function Calendar({ month, currentUserId }: { month: string; currentUserId: string }) {
  const [assignee, setAssignee] = React.useState("")
  const today = getToday()
  const days = getMonthDays(month)
  const { data, error } = useTasks({
    from: days[0],
    to: days[days.length - 1],
    assignee: assignee || undefined,
  })

  return (
    <>
      <PageHeading title="Kalender" description="Fristen, Termine und Aufgaben der Kanzlei.">
        <Button className="h-10 px-4" render={<Link href="/tasks/new" />}>
          <PlusIcon />
          Eintrag anlegen
        </Button>
      </PageHeading>
      <div className="mt-7 flex flex-wrap items-center gap-3">
        <Button
          variant="outline"
          size="icon"
          aria-label="Vorheriger Monat"
          render={<Link href={`/calendar?month=${moveMonth(month, -1)}`} />}
        >
          <ChevronLeftIcon />
        </Button>
        <h2 className="min-w-40 text-center font-medium">
          {monthFormat.format(new Date(`${month}-01`))}
        </h2>
        <Button
          variant="outline"
          size="icon"
          aria-label="Nächster Monat"
          render={<Link href={`/calendar?month=${moveMonth(month, 1)}`} />}
        >
          <ChevronRightIcon />
        </Button>
        <Button variant="ghost" render={<Link href="/calendar" />}>
          Heute
        </Button>
        <div className="sm:ml-auto">
          <AssigneeFilter
            value={assignee}
            currentUserId={currentUserId}
            onChange={setAssignee}
          />
        </div>
      </div>
      <div className="mt-5 flex flex-col gap-3">
        {error ? <FormMessage>{getTaskErrorMessage(error)}</FormMessage> : null}
        {data && data.total > data.tasks.length ? (
          <FormMessage>
            Es werden nur {data.tasks.length} von {data.total} Einträgen gezeigt. Bitte filtern
            Sie nach einer Person.
          </FormMessage>
        ) : null}
        <div className="rounded-[8px] border bg-card">
          <div
            aria-hidden="true"
            className="grid grid-cols-7 border-b text-xs text-muted-foreground max-[760px]:hidden"
          >
            {weekdays.map((weekday) => (
              <span key={weekday} className="px-2 py-2">
                {weekday}
              </span>
            ))}
          </div>
          <ul className="grid grid-cols-7 max-[760px]:grid-cols-1">
            {days.map((day) => {
              const entries = data?.tasks.filter(({ dueOn }) => dueOn === day) ?? []
              const holiday = getHoliday(day, "")
              return (
                <li
                  key={day}
                  aria-label={formatDate(day)}
                  className={cn(
                    "min-h-28 min-w-0 border-r border-b p-1.5 max-[760px]:min-h-0 max-[760px]:border-r-0 max-[760px]:p-3 min-[760px]:[&:nth-child(7n)]:border-r-0",
                    !day.startsWith(month) && "bg-muted/40",
                    !entries.length && day !== today && "max-[760px]:hidden"
                  )}
                >
                  <p className="flex items-center gap-1.5 text-xs">
                    <Link
                      href={`/tasks/new?date=${day}`}
                      aria-label={`Eintrag am ${formatDate(day)} anlegen`}
                      aria-current={day === today ? "date" : undefined}
                      className="grid size-6 shrink-0 place-items-center rounded-full outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 aria-[current=date]:bg-primary aria-[current=date]:text-primary-foreground"
                    >
                      {Number(day.slice(8))}
                    </Link>
                    <span className="truncate text-muted-foreground">{holiday}</span>
                  </p>
                  <ul className="mt-1 flex flex-col gap-1">
                    {entries.map((task) => (
                      <Entry key={task.id} task={task} today={today} />
                    ))}
                  </ul>
                </li>
              )
            })}
          </ul>
        </div>
      </div>
    </>
  )
}
