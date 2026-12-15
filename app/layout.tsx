import { DM_Sans, Geist_Mono, Manrope } from "next/font/google"
import type { Metadata } from "next"

import "./globals.css"
import { ThemeProvider } from "@/components/theme-provider"
import { Providers } from "./providers"
import { cn } from "@/lib/utils";

const dmSans = DM_Sans({subsets:['latin'],variable:'--font-sans'})

const manrope = Manrope({subsets:['latin'],variable:'--font-manrope'})

export const metadata: Metadata = {
  title: "advoc8.me — Mehr Recht. Weniger Verwaltung.",
  description:
    "Die offene Software für Ihre Kanzlei. Entdecken Sie advoc8.me – Open-Source-SaaS für einen klaren, vernetzten Kanzleialltag.",
}

const fontMono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
})

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html
      lang="de"
      suppressHydrationWarning
      className={cn("antialiased", fontMono.variable, "font-sans", dmSans.variable, manrope.variable)}
    >
      <body>
        <Providers>
          <ThemeProvider>{children}</ThemeProvider>
        </Providers>
      </body>
    </html>
  )
}
