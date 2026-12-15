import { FilePlusIcon } from "lucide-react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { UploadDialog } from "@/features/documents/components/upload-dialog"

/** The two ways to a new document. */
export function DocumentActions({ clientId }: { clientId?: string }) {
  return (
    <>
      <UploadDialog clientId={clientId} />
      <Button
        className="h-10 px-4"
        render={<Link href={clientId ? `/documents/new?client=${clientId}` : "/documents/new"} />}
      >
        <FilePlusIcon />
        Dokument erstellen
      </Button>
    </>
  )
}
