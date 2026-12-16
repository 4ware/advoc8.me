import { GlobalRegistrator } from "@happy-dom/global-registrator"
import { expect } from "bun:test"
import * as matchers from "@testing-library/jest-dom/matchers"
import { setAssistantForTesting } from "@/features/ai/lib/assistant"
import { setEmailTransportForTesting } from "@/lib/email/transport"
import { setStorageForTesting } from "@/lib/storage"
import { captureTransport } from "@/tests/email"
import { memoryStorage } from "@/tests/storage"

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
  // Keep the runtime's own versions: React Email can't render with happy-dom's
  // streams, and its Request drops cookies like a browser does.
  const { ReadableStream, TransformStream, WritableStream, Headers, Request, Response, fetch } =
    globalThis
  GlobalRegistrator.register({
    url: "http://localhost:3000",
    // Clicking a download would otherwise leave the page, which a browser doesn't
    // do, and break the next test file of the same process.
    settings: {
      navigation: { disableMainFrameNavigation: true, disableFallbackToSetURL: true },
    },
  })
  Object.assign(globalThis, {
    ReadableStream,
    TransformStream,
    WritableStream,
    Headers,
    Request,
    Response,
    fetch,
  })
  // React 18+ needs this flag so Testing Library's `act` works.
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
}

// Extend bun:test's expect with jest-dom matchers (toBeInTheDocument, ...).
expect.extend(matchers as unknown as Parameters<typeof expect.extend>[0])

// Tests never send real email: drop the credentials and capture instead.
// Assert on `sentEmails` from `@/tests/email`.
delete process.env.RESEND_API_KEY
delete process.env.EMAIL_FROM
setEmailTransportForTesting(captureTransport)

// Nor do they touch real files; look at `storedFiles` from `@/tests/storage`.
delete process.env.AWS_ENDPOINT_URL_S3
delete process.env.AWS_ACCESS_KEY_ID
delete process.env.AWS_SECRET_ACCESS_KEY
setStorageForTesting(memoryStorage)

// Nor ask a real AI; pass one from `@/tests/assistant` where it is needed.
delete process.env.MISTRAL_API_KEY
setAssistantForTesting(null)
