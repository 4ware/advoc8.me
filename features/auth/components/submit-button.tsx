"use client"

import { Loader2Icon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useFormContext } from "@/features/auth/hooks/form-context"

export function SubmitButton({ children }: { children: React.ReactNode }) {
  const form = useFormContext()
  return (
    <form.Subscribe selector={(state) => state.isSubmitting}>
      {(isSubmitting) => (
        <Button type="submit" disabled={isSubmitting} className="h-10 w-full">
          {isSubmitting ? (
            <Loader2Icon aria-hidden="true" className="animate-spin" />
          ) : null}
          {children}
        </Button>
      )}
    </form.Subscribe>
  )
}
