import { defineConfig } from "vitest/config"

export default defineConfig({
  test: {
    testTimeout: 20_000,
    name: "pure",
    include: ["src/**/*.test.ts"],
    coverage: {
      enabled: true,
      provider: "istanbul",
      include: ["src/**"],
      exclude: ["**/*.test.ts"],
      reporter: ["text-summary", "json-summary"],
      reportsDirectory: "coverage/pure",
      thresholds: { lines: 100, branches: 100, functions: 100, statements: 100 }
    }
  }
})
