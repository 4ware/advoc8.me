"use client"

import * as React from "react"
import { PlusIcon } from "lucide-react"
import Link from "next/link"
import { FormMessage } from "@/components/form/form-message"
import { PageHeading } from "@/components/page-heading"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select"
import { CaseItems } from "@/features/cases/components/case-items"
import { useCases } from "@/features/cases/hooks/use-cases"
import { getCaseErrorMessage } from "@/features/cases/lib/case-error"
import {
  caseFilters,
  caseStatusLabels,
  legalAreaLabels,
  legalAreas,
} from "@/features/cases/types/case"
import { useColleagues } from "@/features/clients/hooks/use-clients"

const filterLabels = { ...caseStatusLabels, "without-task": "Ohne Wiedervorlage" }

function Filter({
  label,
  all,
  options,
  value,
  onChange,
}: {
  label: string
  all: string
  options: Array<{ value: string; label: string }>
  value: string
  onChange: (value: string) => void
}) {
  return (
    <NativeSelect
      aria-label={label}
      className="h-10 bg-card"
      value={value}
      onChange={(event) => onChange(event.target.value)}
    >
      <NativeSelectOption value="">{all}</NativeSelectOption>
      {options.map((option) => (
        <NativeSelectOption key={option.value} value={option.value}>
          {option.label}
        </NativeSelectOption>
      ))}
    </NativeSelect>
  )
}

export function CaseList() {
  const [search, setSearch] = React.useState("")
  const [filter, setFilter] = React.useState("")
  const [area, setArea] = React.useState("")
  const [responsible, setResponsible] = React.useState("")
  const colleagues = useColleagues()
  // Typing stays fast while the list follows.
  const deferredSearch = React.useDeferredValue(search.trim())
  const { data, error, isPending } = useCases({
    search: deferredSearch || undefined,
    filter: caseFilters.find((value) => value === filter),
    area: legalAreas.find((value) => value === area),
    responsible: responsible || undefined,
  })
  const isFiltered = Boolean(deferredSearch || filter || area || responsible)

  return (
    <>
      <PageHeading title="Akten" description="Alle Akten Ihrer Kanzlei.">
        <Button className="h-10 px-4" render={<Link href="/cases/new" />}>
          <PlusIcon />
          Akte anlegen
        </Button>
      </PageHeading>
      <div className="mt-7 flex flex-wrap gap-3">
        <Input
          type="search"
          aria-label="Akten suchen"
          placeholder="Aktenzeichen, Bezeichnung oder Name"
          className="h-10 w-full bg-card sm:w-80"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <Filter
          label="Nach Status filtern"
          all="Jeder Status"
          options={caseFilters.map((value) => ({ value, label: filterLabels[value] }))}
          value={filter}
          onChange={setFilter}
        />
        <Filter
          label="Nach Sachgebiet filtern"
          all="Alle Sachgebiete"
          options={legalAreas.map((value) => ({ value, label: legalAreaLabels[value] }))}
          value={area}
          onChange={setArea}
        />
        <Filter
          label="Nach Person filtern"
          all="Alle Zuständigen"
          options={(colleagues.data ?? []).map(({ userId, name }) => ({
            value: userId,
            label: name,
          }))}
          value={responsible}
          onChange={setResponsible}
        />
      </div>
      <div className="mt-5 flex flex-col gap-3">
        {error ? <FormMessage>{getCaseErrorMessage(error)}</FormMessage> : null}
        {isPending ? (
          <p role="status" className="text-sm text-muted-foreground">
            Akten werden geladen …
          </p>
        ) : null}
        {data?.cases.length ? (
          <div className="rounded-[8px] border bg-card">
            <CaseItems cases={data.cases} />
          </div>
        ) : data ? (
          <p className="rounded-[8px] border bg-card px-5 py-12 text-center text-sm text-muted-foreground">
            {isFiltered ? "Keine passenden Akten gefunden." : "Noch keine Akten."}
          </p>
        ) : null}
        {data && data.total > data.cases.length ? (
          <p className="text-sm text-muted-foreground">
            {data.cases.length} von {data.total} Akten. Bitte grenzen Sie die Suche ein.
          </p>
        ) : null}
      </div>
    </>
  )
}
