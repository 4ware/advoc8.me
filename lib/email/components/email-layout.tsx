import type { ReactNode } from "react"
import {
  Body,
  Container,
  Head,
  Heading,
  Hr,
  Html,
  Preview,
  Section,
  Tailwind,
  Text,
  pixelBasedPreset,
} from "react-email"

// Email clients don't support CSS variables or oklch(), so the brand colors
// from `app/globals.css` are repeated here as hex values.
const theme = {
  presets: [pixelBasedPreset],
  theme: {
    extend: {
      colors: {
        navy: "#0A2463",
        brand: "#3E92CC",
        page: "#FFFAFF",
        muted: "#5F6773",
        line: "#E0E5EC",
      },
    },
  },
}

/** Shared frame for every email: logo, heading, content and footer. */
export function EmailLayout({
  preview,
  heading,
  children,
}: {
  /** Shown next to the subject in the inbox. */
  preview: string
  heading: string
  children: ReactNode
}) {
  return (
    <Html lang="de">
      <Tailwind config={theme}>
        <Head />
        <Body className="bg-page m-0 font-sans">
          <Preview>{preview}</Preview>
          <Container className="mx-auto max-w-[560px] px-6 py-10">
            <Text className="text-navy m-0 text-[22px] font-bold">
              advoc<span className="text-brand">8</span>
              <span className="font-normal">.me</span>
            </Text>
            <Section className="border-line mt-6 rounded-[8px] border border-solid bg-white p-8">
              <Heading as="h1" className="text-navy m-0 mb-4 text-[24px] leading-[32px]">
                {heading}
              </Heading>
              {children}
            </Section>
            <Hr className="border-line mt-8 mb-4 border-0 border-t border-solid" />
            <Text className="text-muted m-0 text-[12px] leading-[20px]">
              advoc8.me · Offene Software. Für eine starke Kanzlei.
            </Text>
          </Container>
        </Body>
      </Tailwind>
    </Html>
  )
}
