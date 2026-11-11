import { playwrightReporters } from "@sth-life/testing/Ci.ts"
import { defineConfig, devices } from "@playwright/test"
import { defineBddConfig } from "playwright-bdd"

const testDir = defineBddConfig({
  features: "e2e/features/*.feature",
  steps: ["e2e/steps/*.ts", "e2e/support/fixtures.ts"],
  outputDir: "test-results/bdd"
})

export default defineConfig({
  testDir,
  globalSetup: "./e2e/global-setup.ts",
  outputDir: "test-results/e2e",
  workers: 1,
  retries: 1,
  fullyParallel: false,
  reporter: playwrightReporters(),
  timeout: 90_000,
  expect: { timeout: 10_000 },
  use: { trace: "retain-on-failure" },
  projects: [
    {
      name: "desktop",
      use: { ...devices["Desktop Chrome"], channel: "chrome", launchOptions: { chromiumSandbox: true } },
      grepInvert: /@phone/
    },
    { name: "iphone", use: { ...devices["iPhone 15"] }, grepInvert: /@desktop/ }
  ]
})
