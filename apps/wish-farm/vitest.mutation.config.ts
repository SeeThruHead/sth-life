import { defineConfig } from "vitest/config"

export default defineConfig({
  test: {
    name: "mutation",
    include: [
      "src/kernel/**/*.test.ts",
      "src/domains/**/*.test.ts",
      "src/features/**/*.test.ts",
      "src/app/**/*.test.ts",
      "src/client/pages/**/*.test.ts",
      "src/client/app/**/*.test.ts",
      "test/**/*.test.ts"
    ],
    sequence: { concurrent: false },
    maxWorkers: 1
  }
})
