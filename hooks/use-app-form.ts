"use client"

import { createFormHook } from "@tanstack/react-form"
import { CheckboxField } from "@/components/form/checkbox-field"
import { PasswordField } from "@/components/form/password-field"
import { SelectField } from "@/components/form/select-field"
import { SubmitButton } from "@/components/form/submit-button"
import { TextField } from "@/components/form/text-field"
import { TextareaField } from "@/components/form/textarea-field"
import { fieldContext, formContext } from "@/components/form/form-context"

/** TanStack Form with the app's form fields. */
export const { useAppForm } = createFormHook({
  fieldContext,
  formContext,
  fieldComponents: { TextField, PasswordField, SelectField, CheckboxField, TextareaField },
  formComponents: { SubmitButton },
})
