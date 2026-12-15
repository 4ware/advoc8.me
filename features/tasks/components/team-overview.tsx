"use client"

import { FormMessage } from "@/components/form/form-message"
import { TextLink } from "@/components/text-link"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { useTeamLoad } from "@/features/tasks/hooks/use-tasks"
import { getTaskErrorMessage } from "@/features/tasks/lib/task-error"
import { cn } from "@/lib/utils"

/** Open items per person, to spread the work. */
export function TeamOverview() {
  const { data, error } = useTeamLoad()
  if (error) return <FormMessage>{getTaskErrorMessage(error)}</FormMessage>
  return (
    <div className="rounded-[8px] border bg-card">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="pl-5">Person</TableHead>
            <TableHead className="text-right">Überfällig</TableHead>
            <TableHead className="text-right">Heute</TableHead>
            <TableHead className="text-right">Nächste 7 Tage</TableHead>
            <TableHead className="text-right">Davon Fristen</TableHead>
            <TableHead className="pr-5 text-right">Offen gesamt</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {data?.map(({ userId, name, overdue, today, nextWeek, deadlines, open }) => (
            <TableRow key={userId ?? "none"}>
              <TableCell className="pl-5">
                <TextLink href={`/tasks?assignee=${userId ?? "none"}`}>{name}</TextLink>
              </TableCell>
              <TableCell
                className={cn("text-right", overdue > 0 && "font-semibold text-destructive")}
              >
                {overdue}
              </TableCell>
              <TableCell className="text-right">{today}</TableCell>
              <TableCell className="text-right">{nextWeek}</TableCell>
              <TableCell className="text-right">{deadlines}</TableCell>
              <TableCell className="pr-5 text-right">{open}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}
