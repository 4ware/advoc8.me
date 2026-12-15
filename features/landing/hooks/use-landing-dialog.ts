"use client"

import * as React from "react"
import type { LandingDialog } from "@/features/landing/types/landing"

type LandingDialogContextValue = {
  openDialog: (dialog: LandingDialog) => void
}

export const LandingDialogContext =
  React.createContext<LandingDialogContextValue | null>(null)

/** Opens the landing page dialogs from anywhere below the provider. */
export function useLandingDialog() {
  const context = React.useContext(LandingDialogContext)
  if (!context) {
    throw new Error("useLandingDialog must be used within LandingDialogProvider")
  }
  return context
}
