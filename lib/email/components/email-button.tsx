import type { ReactNode } from "react"
import { Button, Link, Text } from "react-email"

/** Call to action, with the plain link below for clients that hide buttons. */
export function EmailButton({ href, children }: { href: string; children: ReactNode }) {
  return (
    <>
      <Button
        href={href}
        className="bg-navy box-border rounded-[6px] px-5 py-3 text-[14px] font-semibold text-white no-underline"
      >
        {children}
      </Button>
      <Text className="text-muted mt-6 mb-0 text-[12px] leading-[20px]">
        Falls der Button nicht funktioniert, öffnen Sie diesen Link:
        <br />
        <Link href={href} className="text-brand break-all">
          {href}
        </Link>
      </Text>
    </>
  )
}
