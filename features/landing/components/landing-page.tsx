import { LandingHeader } from "@/features/landing/components/landing-header"
import { Hero } from "@/features/landing/components/hero"
import { ProductPreview } from "@/features/landing/components/product-preview"
import { Values } from "@/features/landing/components/values"
import { Features } from "@/features/landing/components/features"
import { OpenSource } from "@/features/landing/components/open-source"
import { Faq } from "@/features/landing/components/faq"
import { FinalCta } from "@/features/landing/components/final-cta"
import { LandingFooter } from "@/features/landing/components/landing-footer"

/** The advoc8.me landing page, composed of its section components. */
export function LandingPage() {
  return (
    <div className="flex min-h-svh flex-col">
      <LandingHeader />
      <main className="flex-1">
        <Hero />
        <ProductPreview />
        <Values />
        <Features />
        <OpenSource />
        <Faq />
        <FinalCta />
      </main>
      <LandingFooter />
    </div>
  )
}
