import { GlobalRegistrator } from "@happy-dom/global-registrator"
import { expect } from "bun:test"
import * as matchers from "@testing-library/jest-dom/matchers"

/**
 * Global test setup for DOM tests.
 *
 * Import this BEFORE `@testing-library/*` in any test file that needs the DOM:
 *
 *   import "@/tests/setup"
 *   import { render, screen } from "@testing-library/react"
 *
 * (bun evaluates a test file's imports before running bunfig `preload`,
 * so the static import is what guarantees the DOM exists before RTL loads.)
 */

// Idempotent: bun's preload may run this again after test imports.
if (typeof document === "undefined") {
  GlobalRegistrator.register()
  // React 18+ needs this flag so Testing Library's `act` works.
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
}

// Extend bun:test's expect with jest-dom matchers (toBeInTheDocument, ...).
expect.extend(matchers as unknown as Parameters<typeof expect.extend>[0])
