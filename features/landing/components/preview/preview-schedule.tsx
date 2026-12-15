import { EllipsisIcon } from "lucide-react"
import { previewAppointments } from "@/features/landing/lib/content"
import { cn } from "@/lib/utils"

/** "Heute im Blick" schedule list of the illustrative dashboard. */
export function PreviewSchedule({ className }: { className?: string }) {
  return (
    <div className={cn("mt-3 rounded-[5px] border", className)}>
      <div className="flex items-center justify-between p-2.5">
        <h4 className="text-[9px] font-semibold">Heute im Blick</h4>
        <EllipsisIcon aria-hidden="true" className="size-3.5" />
      </div>
      {previewAppointments.map((appointment) => {
        const isDeadline = appointment.kind === "Frist"
        return (
          <div
            key={appointment.title}
            className="flex items-center gap-[9px] border-t px-2.5 py-2"
          >
            <span className="text-[7px] text-muted-foreground">{appointment.time}</span>
            <span
              aria-hidden="true"
              className={cn(
                "h-[22px] w-0.5",
                isDeadline ? "bg-accent" : "bg-secondary-foreground"
              )}
            />
            <div>
              <p className="text-[7px] font-medium group-data-expanded/dash:text-[10px]">
                {appointment.title}
              </p>
              <p className="mt-[3px] text-[5px] text-muted-foreground group-data-expanded/dash:text-[8px]">
                {appointment.context}
              </p>
            </div>
            <span
              className={cn(
                "ml-auto rounded-[3px] px-[5px] py-[3px] text-[5px]",
                isDeadline
                  ? "bg-[color-mix(in_srgb,var(--accent)_8%,var(--card))] text-accent"
                  : "bg-wash text-secondary-foreground"
              )}
            >
              {appointment.kind}
            </span>
          </div>
        )
      })}
    </div>
  )
}
