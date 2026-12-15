"use client"

import { Loader2Icon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useFormContext } from "@/components/form/form-context"
import { cn } from "@/lib/utils"

export function SubmitButton({
  className,
  children,
}: {
  className?: string
  children: React.ReactNode
}) {
  const form = useFormContext()
  return (
    <form.Subscribe selector={(state) => state.isSubmitting}>
      {(isSubmitting) => (
        <Button type="submit" disabled={isSubmitting} className={cn("h-10 w-full", className)}>
          {isSubmitting ? (
            <Loader2Icon aria-hidden="true" className="animate-spin" />
          ) : null}
          {children}
        </Button>
      )}
    </form.Subscribe>
  )
}
