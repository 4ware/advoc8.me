import { DialogDescription } from "@/components/ui/dialog"
import { PreviewDashboard } from "@/features/landing/components/preview/preview-dashboard"

/** Body of the demo dialog: the enlarged, explorable product preview. */
export function DemoDialogContent() {
  return (
    <>
      <DialogDescription className="mt-[15px] mb-[22px] text-[12px] leading-[1.7]">
        Erkunden Sie die Bereiche links. Diese Vorschau zeigt das Produktkonzept
        mit Beispieldaten — keine echte Kanzleianwendung.
      </DialogDescription>
      <div className="overflow-x-auto">
        <PreviewDashboard expanded />
      </div>
    </>
  )
}
