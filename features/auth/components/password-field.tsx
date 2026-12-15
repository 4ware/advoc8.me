"use client"

import * as React from "react"
import { EyeIcon, EyeOffIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { FormField } from "@/features/auth/components/form-field"

/** Password input with a button that shows the password as plain text. */
export function PasswordField({
  label,
  action,
  autoComplete,
}: {
  label: string
  action?: React.ReactNode
  autoComplete: "current-password" | "new-password"
}) {
  const [visible, setVisible] = React.useState(false)

  return (
    <FormField label={label} action={action}>
      {(control) => (
        <div className="relative">
          <Input
            className="h-10 pr-11"
            type={visible ? "text" : "password"}
            autoComplete={autoComplete}
            autoCapitalize="none"
            spellCheck={false}
            {...control}
          />
          <Button
            variant="ghost"
            size="icon-sm"
            aria-controls={control.id}
            aria-label={`${label}: ${visible ? "Eingabe verbergen" : "Eingabe anzeigen"}`}
            onClick={() => setVisible((current) => !current)}
            className="absolute top-1 right-1 text-muted-foreground"
          >
            {visible ? <EyeOffIcon /> : <EyeIcon />}
          </Button>
        </div>
      )}
    </FormField>
  )
}
