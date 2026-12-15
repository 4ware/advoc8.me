import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent } from "@/components/ui/card"
import { PreviewCases } from "@/features/landing/components/preview/preview-cases"
import { PreviewSchedule } from "@/features/landing/components/preview/preview-schedule"
import { PreviewSidebar } from "@/features/landing/components/preview/preview-sidebar"
import { PreviewStats } from "@/features/landing/components/preview/preview-stats"

/**
 * The illustrative product preview: a mock advoc8.me dashboard with example
 * data, framed as the app window inside the landing page.
 */
export function PreviewDashboard() {
  return (
    <Card className="overflow-hidden text-start">
      <CardContent className="flex flex-col gap-6 p-0 sm:flex-row">
        <PreviewSidebar />
        <div className="flex min-w-0 flex-1 flex-col gap-6 p-6">
          <div className="flex items-center justify-between gap-4">
            <div className="flex flex-col gap-1">
              <span className="text-xs tracking-widest text-muted-foreground uppercase">
                Montag, 14. Dezember
              </span>
              <h3 className="text-xl font-semibold">Guten Morgen, Julia.</h3>
              <p className="text-sm text-muted-foreground">
                Alles bereit für einen guten Kanzleitag.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant="outline">Neu</Badge>
              <Avatar>
                <AvatarFallback>JM</AvatarFallback>
              </Avatar>
            </div>
          </div>
          <PreviewStats />
          <div className="grid gap-8 lg:grid-cols-2">
            <PreviewCases />
            <PreviewSchedule />
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
