import { defineConfig, devices } from "@playwright/test"

// E2E tests are colocated with the page/route they exercise and named
// `*.e2e.ts` (so `bun test` never picks them up).
export default defineConfig({
  testMatch: /.*\.e2e\.ts/,
  use: {
    baseURL: "http://localhost:3000",
  },
  webServer: {
    command: "npm run dev",
    url: "http://localhost:3000",
    reuseExistingServer: true,
    timeout: 120_000,
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
})
