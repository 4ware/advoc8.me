// Type support for jest-dom matchers (toBeInTheDocument, toHaveTextContent, ...)
// with bun:test's `expect`. The runtime extension happens in `tests/setup.ts`.
import type { TestingLibraryMatchers } from "@testing-library/jest-dom/matchers"

declare module "bun:test" {
  // Adds to bun's interface, which only another interface can do.
  // eslint-disable-next-line @typescript-eslint/no-empty-object-type
  interface Matchers<T> extends TestingLibraryMatchers<T, void> {}
}
