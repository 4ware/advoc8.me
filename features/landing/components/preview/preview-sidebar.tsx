import { Logo } from "@/components/logo"
import { Separator } from "@/components/ui/separator"
import { previewNav } from "@/features/landing/lib/content"

/**
 * Sidebar of the illustrative product preview: workspace switcher and main
 * navigation of the mock Kanzlei workspace.
 */
export function PreviewSidebar() {
  return (
    <aside className="hidden w-56 shrink-0 flex-col gap-4 border-r p-4 md:flex">
      <div className="flex items-center gap-2">
        <Logo wordmark={false} />
        <div className="flex flex-col">
          <span className="text-sm font-medium">Kanzlei Westend</span>
          <span className="text-xs text-muted-foreground">Ihr Arbeitsbereich</span>
        </div>
      </div>
      <Separator />
      <nav aria-label="Vorschau-Navigation" className="flex flex-col gap-1">
        {previewNav.map((item, index) => (
          <span
            key={item}
            aria-current={index === 0 ? "page" : undefined}
            data-active={index === 0 ? "" : undefined}
            className="flex items-center justify-between rounded-md px-3 py-2 text-sm text-muted-foreground data-[active]:bg-accent data-[active]:text-accent-foreground"
          >
            {item}
            {item === "Akten" ? (
              <span className="text-xs tabular-nums">24</span>
            ) : null}
          </span>
        ))}
      </nav>
      <Separator />
      <p className="text-xs text-muted-foreground">Offen. Sicher. Ihrs.</p>
    </aside>
  )
}
