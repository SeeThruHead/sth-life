import { defineConfig } from "vitest/config"

export default defineConfig({
  test: {
    testTimeout: 20_000,
    name: "rewards",
    include: ["src/**/*.test.ts", "lint/**/*.test.ts"],
    sequence: { concurrent: false },
    coverage: {
      enabled: true,
      provider: "istanbul",
      include: ["src/**"],
      exclude: ["**/*.test.ts", "src/app/server.ts"],
      reporter: ["text-summary", "json-summary"],
      thresholds: { lines: 100, branches: 100, functions: 100, statements: 100 }
    }
  }
})
