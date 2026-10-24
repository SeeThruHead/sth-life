import { defineConfig } from "vitest/config"

export default defineConfig({
  test: {
    name: "platform",
    include: ["src/**/*.test.ts"],
    sequence: { concurrent: false },
    coverage: {
      enabled: true,
      provider: "istanbul",
      include: ["src/**"],
      exclude: ["**/*.test.ts", "**/*.testing.ts"],
      reporter: ["text-summary", "json-summary"],
      thresholds: { lines: 100, branches: 100, functions: 100, statements: 100 }
    }
  }
})
