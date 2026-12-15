import type { Metadata } from "next"
import { EmailRequestForm } from "@/features/auth/components/email-request-form"

export const metadata: Metadata = { title: "Passwort vergessen — advoc8.me" }

export default function ForgotPasswordPage() {
  return <EmailRequestForm purpose="reset-password" />
}
