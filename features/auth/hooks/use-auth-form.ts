"use client"

import { createFormHook } from "@tanstack/react-form"
import { PasswordField } from "@/features/auth/components/password-field"
import { SubmitButton } from "@/features/auth/components/submit-button"
import { TextField } from "@/features/auth/components/text-field"
import { fieldContext, formContext } from "@/features/auth/hooks/form-context"

/** TanStack Form with the auth pages' fields. */
export const { useAppForm: useAuthForm } = createFormHook({
  fieldContext,
  formContext,
  fieldComponents: { TextField, PasswordField },
  formComponents: { SubmitButton },
})
