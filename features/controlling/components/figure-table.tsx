"use client"

import * as React from "react"
import { cn } from "cn"
import { DownloadIcon } from "lucide-react"
import { Panel, PanelEmpty } from "@/components/panel"
import { Button } from "@/components/ui/button"
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { downloadCsv, type CsvValue } from "@/lib/csv"

export type TableColumn<T> = {
  label: string
  /** Names the column in the file, where it has to say its unit. */
  csvLabel?: string
  /** For the file; left out of it without. */
  csv?: (row: T) => CsvValue
  cell: (row: T) => React.ReactNode
  /** The sum below the column. */
  total?: React.ReactNode
  isText?: boolean
}

const SHORT = 20

/** A table that can be saved as a file. The file always has all rows. */
export function FigureTable<T>({
  title,
  rows,
  columns,
  getKey,
  fileName,
  empty,
  action,
}: {
  title: string
  rows: T[]
  columns: TableColumn<T>[]
  getKey: (row: T) => string
  fileName: string
  empty: string
  action?: React.ReactNode
}) {
  const [showAll, setShowAll] = React.useState(false)
  const exported = columns.flatMap(({ label, csvLabel, csv }) =>
    csv ? [{ label: csvLabel ?? label, csv }] : []
  )
  const visible = showAll ? rows : rows.slice(0, SHORT)
  const align = (isText?: boolean) => cn("px-5 py-3", !isText && "text-right tabular-nums")
  return (
    <Panel
      title={title}
      action={
        <div className="flex flex-wrap items-center gap-2">
          {action}
          <Button
            variant="outline"
            disabled={!rows.length}
            onClick={() =>
              downloadCsv(`${fileName}.csv`, [
                exported.map(({ label }) => label),
                ...rows.map((row) => exported.map(({ csv }) => csv(row))),
              ])
            }
          >
            <DownloadIcon aria-hidden="true" />
            CSV
          </Button>
        </div>
      }
    >
      {rows.length ? (
        <>
          <Table aria-label={title}>
            <TableHeader>
              <TableRow>
                {columns.map(({ label, isText }) => (
                  <TableHead key={label} className={cn("px-5", !isText && "text-right")}>
                    {label}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {visible.map((row) => (
                <TableRow key={getKey(row)}>
                  {columns.map(({ label, cell, isText }) => (
                    <TableCell
                      key={label}
                      className={cn(align(isText), isText && "min-w-44 whitespace-normal")}
                    >
                      {cell(row)}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
            {columns.some(({ total }) => total !== undefined) ? (
              <TableFooter>
                <TableRow>
                  {columns.map(({ label, total, isText }) => (
                    <TableCell key={label} className={align(isText)}>
                      {total}
                    </TableCell>
                  ))}
                </TableRow>
              </TableFooter>
            ) : null}
          </Table>
          {rows.length > SHORT ? (
            <div className="flex flex-wrap items-center gap-3 border-t px-5 py-3 text-sm text-muted-foreground">
              {visible.length} von {rows.length} Einträgen. Summen gelten für alle.
              <Button variant="outline" onClick={() => setShowAll(!showAll)}>
                {showAll ? "Weniger anzeigen" : "Alle anzeigen"}
              </Button>
            </div>
          ) : null}
        </>
      ) : (
        <PanelEmpty>{empty}</PanelEmpty>
      )}
    </Panel>
  )
}
