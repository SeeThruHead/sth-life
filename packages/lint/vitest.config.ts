import { defineConfig } from "vitest/config"

export default defineConfig({
  test: {
    name: "lint",
    include: ["*.test.ts"],
    coverage: {
      enabled: true,
      provider: "istanbul",
      include: ["duplicates.ts", "typeOnly.ts"],
      reporter: ["text-summary", "json-summary"],
      thresholds: { lines: 100, branches: 100, functions: 100, statements: 100 }
    }
  }
})
