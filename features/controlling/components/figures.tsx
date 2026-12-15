export type Figure = { label: string; value: string; note?: string | null }

/** The numbers a view leads with. */
export function Figures({ label, figures }: { label: string; figures: Figure[] }) {
  return (
    <dl aria-label={label} className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {figures.map(({ label, value, note }) => (
        <div key={label} className="rounded-[8px] border bg-card p-5">
          <dt className="text-sm text-muted-foreground">{label}</dt>
          <dd className="mt-1.5">
            <span className="block text-[26px] font-semibold tracking-[-0.8px] break-words">
              {value}
            </span>
            {note ? <span className="mt-1 block text-xs text-muted-foreground">{note}</span> : null}
          </dd>
        </div>
      ))}
    </dl>
  )
}

export const Note = ({ children }: { children: React.ReactNode }) => (
  <p className="max-w-prose text-sm text-muted-foreground">{children}</p>
)
