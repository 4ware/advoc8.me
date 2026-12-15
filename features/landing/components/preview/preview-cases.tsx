import { ArrowRightIcon, FolderClosedIcon } from "lucide-react"
import { previewCases } from "@/features/landing/lib/content"
import { cn } from "@/lib/utils"

const cell =
  "px-[5px] py-[9px] first:pl-2.5 last:pr-2.5 min-[1440px]:py-[11px] group-data-expanded/dash:py-3"
const headCell =
  "px-[5px] py-1.5 text-left font-normal first:pl-2.5 last:pr-2.5 min-[1440px]:py-[11px] group-data-expanded/dash:py-3"

/** "Zuletzt bearbeitete Akten" table of the illustrative dashboard. */
export function PreviewCases({ className }: { className?: string }) {
  return (
    <div className={cn("rounded-[5px] border", className)}>
      <div className="flex items-center justify-between p-2.5">
        <h4 className="text-[9px] font-semibold">Zuletzt bearbeitete Akten</h4>
        <span className="flex items-center gap-1 text-[6px] text-secondary-foreground">
          Alle Akten
          <ArrowRightIcon aria-hidden="true" className="size-[11px]" />
        </span>
      </div>
      <table className="w-full table-fixed border-collapse">
        <thead>
          <tr className="border-t bg-muted text-[5px] tracking-[0.6px] text-muted-foreground uppercase">
            <th scope="col" className={cn(headCell, "w-[48%]")}>
              Akte / Mandant
            </th>
            <th scope="col" className={cn(headCell, "w-[28.5%]")}>
              Status
            </th>
            <th scope="col" className={headCell}>
              Bearbeitet
            </th>
          </tr>
        </thead>
        <tbody>
          {previewCases.map((item) => (
            <tr key={item.reference} className="border-t">
              <td className={cell}>
                <div className="flex min-w-0 items-center gap-[7px]">
                  <span
                    aria-hidden="true"
                    className="flex rounded-[4px] bg-wash p-[5px] text-secondary-foreground"
                  >
                    <FolderClosedIcon className="size-[15px]" />
                  </span>
                  <div>
                    <p className="text-[7px] font-medium group-data-expanded/dash:text-[10px]">
                      {item.title}
                    </p>
                    <p className="mt-[3px] text-[5px] text-muted-foreground group-data-expanded/dash:text-[8px]">
                      {item.reference}
                    </p>
                  </div>
                </div>
              </td>
              <td className={cell}>
                <span
                  className={cn(
                    "block w-fit rounded-[3px] px-[5px] py-1 text-[5.5px] whitespace-nowrap group-data-expanded/dash:text-[8px]",
                    item.status === "Wartet auf Antwort"
                      ? "bg-[color-mix(in_srgb,var(--accent)_8%,var(--card))] text-accent"
                      : "bg-wash text-secondary-foreground"
                  )}
                >
                  {item.status}
                </span>
              </td>
              <td className={cell}>
                <div className="flex items-center justify-between gap-[7px] text-[6px] text-muted-foreground group-data-expanded/dash:text-[8px]">
                  {item.edited}
                  <span className="rounded-full bg-wash p-1 text-[5px] text-heading">
                    {item.initials}
                  </span>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
