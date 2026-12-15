import type { EmailChangeStep } from "@/features/auth/types/auth"

const notices: Record<EmailChangeStep, string> = {
  confirmed:
    "Änderung bestätigt. Öffnen Sie jetzt den Link, den wir an Ihre neue E-Mail-Adresse geschickt haben.",
  changed: "Ihre E-Mail-Adresse wurde geändert.",
}

/** Explains the step after a link of an email change (`?email=`) was opened. */
export function emailChangeNotice(step: unknown): string | undefined {
  return step === "confirmed" || step === "changed" ? notices[step] : undefined
}
