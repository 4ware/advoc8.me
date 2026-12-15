import { z } from "zod"

export const PASSWORD_MIN_LENGTH = 8
export const PASSWORD_MAX_LENGTH = 128

export const organizationNameSchema = z
  .string({ error: "Bitte geben Sie den Kanzleinamen ein." })
  .trim()
  .min(2, { error: "Bitte geben Sie den Kanzleinamen ein." })
  .max(100, { error: "Der Kanzleiname darf höchstens 100 Zeichen lang sein." })

export const userNameSchema = z
  .string()
  .trim()
  .min(2, { error: "Bitte geben Sie Ihren Namen ein." })
  .max(100, { error: "Der Name darf höchstens 100 Zeichen lang sein." })

export const emailSchema = z
  .string()
  .trim()
  .pipe(z.email({ error: "Bitte geben Sie eine gültige E-Mail-Adresse ein." }))

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, { error: "Bitte geben Sie Ihr Passwort ein." }),
})

const newPasswordFields = {
  password: z
    .string()
    .min(PASSWORD_MIN_LENGTH, {
      error: `Das Passwort muss mindestens ${PASSWORD_MIN_LENGTH} Zeichen lang sein.`,
    })
    .max(PASSWORD_MAX_LENGTH, {
      error: `Das Passwort darf höchstens ${PASSWORD_MAX_LENGTH} Zeichen lang sein.`,
    }),
  passwordRepeat: z
    .string()
    .min(1, { error: "Bitte wiederholen Sie das Passwort." }),
}

const passwordsMatch = (values: { password: string; passwordRepeat: string }) =>
  values.password === values.passwordRepeat

const passwordMismatch = {
  path: ["passwordRepeat"],
  error: "Die Passwörter stimmen nicht überein.",
  // Also compare while other fields are still invalid.
  when: ({ value }: { value: unknown }) =>
    z
      .object({ password: z.string(), passwordRepeat: z.string().min(1) })
      .safeParse(value).success,
}

export const signupSchema = z
  .object({
    organizationName: organizationNameSchema,
    name: userNameSchema,
    email: emailSchema,
    ...newPasswordFields,
  })
  .refine(passwordsMatch, passwordMismatch)

/** Signup through an invitation: the Kanzlei and the email address are given. */
export const joinSchema = z
  .object({ name: userNameSchema, ...newPasswordFields })
  .refine(passwordsMatch, passwordMismatch)

export const emailOnlySchema = z.object({ email: emailSchema })

export const resetPasswordSchema = z
  .object(newPasswordFields)
  .refine(passwordsMatch, passwordMismatch)

export const userNameFormSchema = z.object({ name: userNameSchema })

export const changePasswordSchema = z
  .object({
    currentPassword: z
      .string()
      .min(1, { error: "Bitte geben Sie Ihr aktuelles Passwort ein." }),
    ...newPasswordFields,
  })
  .refine(passwordsMatch, passwordMismatch)

export type LoginValues = z.infer<typeof loginSchema>
export type SignupValues = z.infer<typeof signupSchema>
export type JoinValues = z.infer<typeof joinSchema>
export type EmailOnlyValues = z.infer<typeof emailOnlySchema>
export type ResetPasswordValues = z.infer<typeof resetPasswordSchema>
export type UserNameValues = z.infer<typeof userNameFormSchema>
export type ChangePasswordValues = z.infer<typeof changePasswordSchema>

/** Where the two links of an email change lead, as `?email=` on `/profile`. */
export type EmailChangeStep = "confirmed" | "changed"
