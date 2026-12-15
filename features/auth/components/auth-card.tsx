/** Heading, intro and footer shared by the login, signup and password pages. */
export function AuthCard({
  title,
  description,
  footer,
  children,
}: {
  title: string
  description?: React.ReactNode
  footer?: React.ReactNode
  children?: React.ReactNode
}) {
  return (
    <div className="w-full max-w-[440px]">
      <div className="rounded-[10px] border bg-card p-8 shadow-float max-[480px]:p-6">
        <h1 className="font-heading text-2xl font-semibold tracking-tight text-heading">
          {title}
        </h1>
        {description ? (
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            {description}
          </p>
        ) : null}
        {children ? <div className="mt-7">{children}</div> : null}
      </div>
      {footer ? (
        <p className="mt-6 text-center text-sm text-muted-foreground">{footer}</p>
      ) : null}
    </div>
  )
}
