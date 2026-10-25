import { defineConfig } from "vitest/config"

export default defineConfig({
  test: {
    testTimeout: 20_000,
    name: "lint",
    include: ["*.test.ts"],
    coverage: {
      enabled: true,
      provider: "istanbul",
      include: ["duplicates.ts", "typeOnly.ts", "fanIn.ts", "layout.ts"],
      reporter: ["text-summary", "json-summary"],
      thresholds: { lines: 100, branches: 100, functions: 100, statements: 100 }
    }
  }
})
