import { SectionHeading } from "@/features/landing/components/section-heading"
import { landingValues } from "@/features/landing/lib/content"

/** "Ihre Kanzlei. Nur einfacher." — the four value propositions. */
export function Values() {
  return (
    <section className="border-y bg-muted/40">
      <div className="mx-auto w-full max-w-6xl px-6 py-24">
        <SectionHeading
          eyebrow="Ihre Kanzlei. Nur einfacher."
          title={
            <>
              Ein neuer Standard.
              <br />
              <span className="text-muted-foreground">Mit guten Gründen.</span>
            </>
          }
          className="mb-12"
        />
        <ul className="grid gap-8 text-center sm:grid-cols-2 lg:grid-cols-4">
          {landingValues.map((value, index) => (
            <li key={value} className="flex flex-col items-center gap-3">
              <span className="font-mono text-xs text-muted-foreground">
                {String(index + 1).padStart(2, "0")}
              </span>
              <p className="font-medium">{value}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
