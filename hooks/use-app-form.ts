"use client"

import { createFormHook } from "@tanstack/react-form"
import { PasswordField } from "@/components/form/password-field"
import { SubmitButton } from "@/components/form/submit-button"
import { TextField } from "@/components/form/text-field"
import { fieldContext, formContext } from "@/components/form/form-context"

/** TanStack Form with the app's form fields. */
export const { useAppForm } = createFormHook({
  fieldContext,
  formContext,
  fieldComponents: { TextField, PasswordField },
  formComponents: { SubmitButton },
})
