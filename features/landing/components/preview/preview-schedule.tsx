import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { previewAppointments } from "@/features/landing/lib/content"

/** "Heute im Blick" schedule list of the illustrative dashboard. */
export function PreviewSchedule() {
  return (
    <div className="flex flex-col gap-3">
      <h4 className="text-sm font-medium">Heute im Blick</h4>
      <div className="flex flex-col">
        {previewAppointments.map((appointment, index) => (
          <div key={appointment.title}>
            {index > 0 ? <Separator /> : null}
            <div className="flex items-start gap-4 py-3">
              <span className="text-sm tabular-nums text-muted-foreground">
                {appointment.time}
              </span>
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <span className="truncate text-sm font-medium">{appointment.title}</span>
                <span className="truncate text-xs text-muted-foreground">
                  {appointment.context}
                </span>
              </div>
              <Badge variant="outline">{appointment.kind}</Badge>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
