import stylex from "@stylexjs/unplugin/vite"
import { storybookTest } from "@storybook/addon-vitest/vitest-plugin"
import { playwright } from "@vitest/browser-playwright"
import { defineConfig } from "vitest/config"
import { fullCoverage } from "./vitest.shared.ts"

export default defineConfig({
  plugins: [stylex({ devMode: "full" }), storybookTest({ configDir: ".storybook" })],
  optimizeDeps: {
    include: [
      "effect/ai",
      "effect/encoding",
      "effect/http",
      "effect/rpc",
      "foldkit",
      "foldkit/command",
      "foldkit/html",
      "foldkit/message",
      "foldkit/mount",
      "foldkit/submodel",
      "foldkit/subscription"
    ]
  },
  test: {
    testTimeout: 20_000,
    name: "components",
    browser: { enabled: true, headless: true, provider: playwright(), instances: [{ browser: "chromium" }] },
    coverage: {
      ...fullCoverage(["src/client/components/**", "src/client/pages/**/*Page.ts"]),
      reportsDirectory: "coverage/components"
    }
  }
})
