import { PageHeading } from "@/components/page-heading"
import { TabLinks } from "@/components/tab-links"
import { DocumentActions } from "@/features/documents/components/document-actions"
import { DocumentList } from "@/features/documents/components/document-list"
import { TemplateList } from "@/features/documents/components/template-list"

const tabs = [
  { id: "documents", label: "Dokumente", href: "/documents" },
  { id: "templates", label: "Vorlagen", href: "/documents/templates" },
]

export function Documents({ view }: { view: "documents" | "templates" }) {
  return (
    <>
      <PageHeading
        title="Dokumente"
        description="Alle Unterlagen der Kanzlei, auch dem Inhalt nach durchsuchbar."
      >
        <DocumentActions />
      </PageHeading>
      <TabLinks label="Bereiche der Dokumente" tabs={tabs} activeId={view} />
      <div className="mt-6">{view === "templates" ? <TemplateList /> : <DocumentList />}</div>
    </>
  )
}
