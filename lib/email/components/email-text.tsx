import type { ReactNode } from "react"
import { Text } from "react-email"

/** Standard paragraph inside `EmailLayout`. */
export function EmailText({ children }: { children: ReactNode }) {
  return (
    <Text className="text-muted m-0 mb-5 text-[16px] leading-[26px]">{children}</Text>
  )
}
