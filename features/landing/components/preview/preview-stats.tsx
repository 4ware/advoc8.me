import { CheckIcon, Clock3Icon, FolderClosedIcon } from "lucide-react"
import { previewStats } from "@/features/landing/lib/content"

const statIcons = [FolderClosedIcon, CheckIcon, Clock3Icon]

/** The three KPI cards of the illustrative dashboard. */
export function PreviewStats() {
  return (
    <div className="my-[18px] grid grid-cols-3 gap-[9px] min-[1440px]:my-5">
      {previewStats.map((stat, index) => {
        const Icon = statIcons[index] ?? FolderClosedIcon
        return (
          <div key={stat.label} className="rounded-[5px] border p-2.5">
            <div className="flex items-center justify-between text-[7px] text-muted-foreground group-data-expanded/dash:text-[10px]">
              <span>{stat.label}</span>
              <Icon aria-hidden="true" className="size-[13px] shrink-0" />
            </div>
            <p className="my-[5px] text-[24px] leading-none font-semibold tracking-[-1px] group-data-expanded/dash:text-[30px]">
              {stat.value}
            </p>
            <p className="flex items-center gap-[3px] text-[6px] leading-[13.5px] text-muted-foreground">
              {index === 1 ? (
                <span aria-hidden="true" className="size-1 rounded-full bg-accent" />
              ) : null}
              {stat.hint}
            </p>
          </div>
        )
      })}
    </div>
  )
}
