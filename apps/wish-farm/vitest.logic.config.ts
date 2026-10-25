import { defineConfig } from "vitest/config"
import { fullCoverage } from "./vitest.shared.ts"

export default defineConfig({
  test: {
    testTimeout: 20_000,
    name: "logic",
    include: [
      "src/client/pages/**/*.test.ts",
      "src/client/app/**/*.test.ts",
      "lint/**/*.test.ts",
      "tools/**/*.test.ts"
    ],
    coverage: {
      ...fullCoverage([
        "src/client/pages/**/update.ts",
        "src/client/pages/**/model.ts",
        "src/client/app/**/update.ts",
        "src/client/pages/**/props.ts",
        "tools/attribution.ts"
      ]),
      reportsDirectory: "coverage/logic"
    }
  }
})
