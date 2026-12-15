/** One card of the profile page: explanation on the left, form on the right. */
export function ProfileSection({
  title,
  description,
  children,
}: {
  title: string
  description: string
  children: React.ReactNode
}) {
  return (
    <section
      aria-label={title}
      className="grid grid-cols-[1fr_1.4fr] gap-8 rounded-[8px] border bg-card p-6 max-[760px]:grid-cols-1 max-[760px]:gap-5 max-[760px]:p-5"
    >
      <div>
        <h2 className="text-sm font-semibold">{title}</h2>
        <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{description}</p>
      </div>
      {children}
    </section>
  )
}
