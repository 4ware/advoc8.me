"use client"

import * as React from "react"
import { BellIcon, FileTextIcon, PlusIcon, SearchIcon, UsersIcon } from "lucide-react"
import { PreviewCases } from "@/features/landing/components/preview/preview-cases"
import { PreviewList } from "@/features/landing/components/preview/preview-list"
import { PreviewSchedule } from "@/features/landing/components/preview/preview-schedule"
import { PreviewSidebar } from "@/features/landing/components/preview/preview-sidebar"
import { PreviewStats } from "@/features/landing/components/preview/preview-stats"
import { previewClients, previewDocuments } from "@/features/landing/lib/content"
import type { PreviewSection } from "@/features/landing/types/landing"
import { cn } from "@/lib/utils"

/**
 * The illustrative product preview: a mock advoc8.me dashboard with example
 * data whose areas can be switched in the sidebar.
 */
export function PreviewDashboard({ className }: { className?: string }) {
  const [section, setSection] = React.useState<PreviewSection>("Übersicht")
  const isOverview = section === "Übersicht"

  return (
    <div
      className={cn(
        "relative flex min-h-[380px] w-[640px] overflow-hidden rounded-[9px] border bg-card text-[9px] text-heading shadow-float min-[1440px]:w-[730px]",
        className
      )}
    >
      <PreviewSidebar section={section} onSectionChange={setSection} />
      <div className="min-w-0 flex-1">
        <div className="flex h-[43px] items-center justify-between border-b px-5 text-[8px]">
          <span>{section}</span>
          <div aria-hidden="true" className="flex items-center gap-[15px] text-muted-foreground">
            <SearchIcon className="size-3.5" />
            <BellIcon className="size-3.5" />
            <span className="grid size-[23px] place-items-center rounded-full bg-wash text-[7px] font-semibold text-heading">
              JM
            </span>
          </div>
        </div>
        <div className="px-[19px] pt-[19px] pb-2.5 min-[1440px]:p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[6px] leading-[13.5px] tracking-[1px] text-muted-foreground uppercase">
                Montag, 14. Dezember
              </p>
              <h3 className="my-1 font-heading text-[19px] font-[650] tracking-[-0.7px]">
                {isOverview ? "Guten Morgen, Julia" : section}
                <span className="text-secondary-foreground">.</span>
              </h3>
              <p className="text-[8px] text-muted-foreground">
                {isOverview
                  ? "Alles bereit für einen guten Kanzleitag."
                  : "Ihre Kanzlei. Klar organisiert."}
              </p>
            </div>
            <span
              aria-hidden="true"
              className="flex items-center gap-1 rounded-[4px] border px-2 py-[5px] text-[7px]"
            >
              <PlusIcon className="size-3" />
              Neu
            </span>
          </div>
          {isOverview ? <PreviewStats /> : null}
          {isOverview || section === "Akten" ? (
            <PreviewCases className={isOverview ? undefined : "mt-[18px]"} />
          ) : null}
          {isOverview || section === "Kalender" ? (
            <PreviewSchedule className={isOverview ? undefined : "mt-[18px]"} />
          ) : null}
          {section === "Mandanten" ? (
            <PreviewList icon={UsersIcon} items={previewClients} hint="Aktives Mandat" />
          ) : null}
          {section === "Dokumente" ? (
            <PreviewList icon={FileTextIcon} items={previewDocuments} hint="PDF" />
          ) : null}
          <p className="mt-[9px] text-right text-[6px] text-muted-foreground">
            Illustrative Produktvorschau · Beispieldaten
          </p>
        </div>
      </div>
    </div>
  )
}
