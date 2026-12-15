import { SectionHeading } from "@/features/landing/components/section-heading"
import { PreviewDashboard } from "@/features/landing/components/preview/preview-dashboard"

/** "Ein klarer Blick auf Ihre Kanzlei" — product preview section. */
export function ProductPreview() {
  return (
    <section id="demo" className="mx-auto w-full max-w-6xl px-6 pb-24">
      <SectionHeading
        eyebrow="Ein klarer Blick auf Ihre Kanzlei"
        title="Mehr Überblick. Weniger Aufwand."
        description="So fühlt sich ein guter Arbeitstag an."
        className="mb-12"
      />
      <PreviewDashboard />
      <p className="mt-6 text-center text-xs text-muted-foreground">
        Illustrative Produktvorschau · Beispieldaten
      </p>
    </section>
  )
}
