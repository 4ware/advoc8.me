import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render } from "@testing-library/react"
import { mock } from "bun:test"
import {
  AppRouterContext,
  type AppRouterInstance,
} from "next/dist/shared/lib/app-router-context.shared-runtime"
import type { ReactElement } from "react"
import { ThemeProvider } from "@/components/theme-provider"

/** Renders with the providers pages have; import after `@/tests/setup`. */
export function renderWithProviders(element: ReactElement) {
  const router = { replace: mock(), refresh: mock(), push: mock(), prefetch: mock() }
  const view = render(
    <AppRouterContext.Provider value={router as unknown as AppRouterInstance}>
      <QueryClientProvider client={new QueryClient()}>
        <ThemeProvider>{element}</ThemeProvider>
      </QueryClientProvider>
    </AppRouterContext.Provider>
  )
  return { ...view, router }
}
