import { defineConfig } from "vitest/config"
import { fullCoverage, pureDomainModules, pureDomainTests } from "./vitest.shared.ts"

export default defineConfig({
  test: {
    testTimeout: 20_000,
    name: "pure",
    include: ["src/kernel/**/*.test.ts", ...pureDomainTests, "src/client/lib/**/*.test.ts"],
    coverage: {
      ...fullCoverage(["src/kernel/**", ...pureDomainModules, "src/client/lib/**"]),
      reportsDirectory: "coverage/pure"
    }
  }
})
