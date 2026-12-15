"use client"

import * as React from "react"
import { PageHeading } from "@/components/page-heading"
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select"
import { VersionList } from "@/features/versions/components/version-list"
import {
  versionActionLabels,
  versionActions,
  versionedEntities,
  versionedEntityLabels,
} from "@/features/versions/types/version"

/** All changes in the Kanzlei, also to documents that were deleted since. */
export function Versions() {
  const [entity, setEntity] = React.useState("")
  const [action, setAction] = React.useState("")
  return (
    <>
      <PageHeading
        title="Änderungen"
        description="Wer wann was an Mandanten, Akten, Dokumenten, Fristen und Aufgaben geändert hat."
      />
      <div className="mt-7 mb-5 flex flex-wrap gap-3">
        <NativeSelect
          aria-label="Nach Bereich filtern"
          className="h-10 bg-card"
          value={entity}
          onChange={(event) => setEntity(event.target.value)}
        >
          <NativeSelectOption value="">Alle Bereiche</NativeSelectOption>
          {versionedEntities.map((value) => (
            <NativeSelectOption key={value} value={value}>
              {versionedEntityLabels[value]}
            </NativeSelectOption>
          ))}
        </NativeSelect>
        <NativeSelect
          aria-label="Nach Aktion filtern"
          className="h-10 bg-card"
          value={action}
          onChange={(event) => setAction(event.target.value)}
        >
          <NativeSelectOption value="">Jede Aktion</NativeSelectOption>
          {versionActions.map((value) => (
            <NativeSelectOption key={value} value={value}>
              {versionActionLabels[value]}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </div>
      <VersionList
        entity={versionedEntities.find((value) => value === entity)}
        action={versionActions.find((value) => value === action)}
      />
    </>
  )
}
