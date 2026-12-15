import Link from "next/link"

/** Tabs with their own address. */
export function TabLinks({
  label,
  tabs,
  activeId,
}: {
  label: string
  tabs: ReadonlyArray<{ id: string; label: string; href: string }>
  activeId: string
}) {
  return (
    <nav aria-label={label} className="mt-6 flex gap-1 overflow-x-auto border-b">
      {tabs.map((tab) => (
        <Link
          key={tab.id}
          href={tab.href}
          aria-current={tab.id === activeId ? "page" : undefined}
          className="-mb-px rounded-t-sm border-b-2 border-transparent px-3 py-2.5 text-sm whitespace-nowrap text-muted-foreground outline-none hover:text-heading focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset aria-[current=page]:border-primary aria-[current=page]:font-medium aria-[current=page]:text-heading"
        >
          {tab.label}
        </Link>
      ))}
    </nav>
  )
}
