import { FilePlusIcon } from "lucide-react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { UploadDialog } from "@/features/documents/components/upload-dialog"

/** The two ways to a new document. */
export function DocumentActions({ clientId, caseId }: { clientId?: string; caseId?: string }) {
  const start = caseId ? `?case=${caseId}` : clientId ? `?client=${clientId}` : ""
  return (
    <>
      <UploadDialog clientId={clientId} caseId={caseId} />
      <Button
        className="h-10 px-4"
        render={<Link href={`/documents/new${start}`} />}
      >
        <FilePlusIcon />
        Dokument erstellen
      </Button>
    </>
  )
}
