import { cn } from "@/lib/utils"

/** Result of a whole form, as opposed to a single field. */
export function FormMessage({
  tone = "error",
  children,
}: {
  tone?: "error" | "success"
  children: React.ReactNode
}) {
  return (
    <p
      role={tone === "error" ? "alert" : "status"}
      className={cn(
        "rounded-md px-3 py-2.5 text-sm",
        tone === "error" ? "bg-destructive/10 text-destructive" : "bg-wash text-heading"
      )}
    >
      {children}
    </p>
  )
}
