import { Card, CardContent } from "@/components/ui/card"
import { previewStats } from "@/features/landing/lib/content"

/** The three KPI cards of the illustrative dashboard. */
export function PreviewStats() {
  return (
    <div className="grid gap-3 sm:grid-cols-3">
      {previewStats.map((stat) => (
        <Card key={stat.label} size="sm">
          <CardContent className="flex flex-col gap-1">
            <span className="text-xs text-muted-foreground">{stat.label}</span>
            <span className="text-2xl font-semibold tabular-nums">{stat.value}</span>
            <span className="text-xs text-muted-foreground">{stat.hint}</span>
          </CardContent>
        </Card>
      ))}
    </div>
  )
}
