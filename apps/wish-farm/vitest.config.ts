import stylex from "@stylexjs/unplugin/vite"
import { storybookTest } from "@storybook/addon-vitest/vitest-plugin"
import { playwright } from "@vitest/browser-playwright"
import { isPureDomainModule } from "@sth-life/lint/layout.ts"
import {
  componentCoverage,
  domainLayout,
  logicSuite,
  pureSuite,
  select,
  serverSuite
} from "@sth-life/testing/Suites.ts"

const layout = domainLayout(isPureDomainModule)

export default select({
  pure: pureSuite(layout),
  logic: logicSuite(),
  server: serverSuite(layout),
  components: {
    plugins: [stylex({ devMode: "full" }), storybookTest({ configDir: ".storybook" })],
    optimizeDeps: {
      include: [
        "effect/ai",
        "effect/crypto",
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
      browser: {
        enabled: true,
        headless: true,
        connectTimeout: 180_000,
        provider: playwright({ launchOptions: { channel: "chrome", chromiumSandbox: true } }),
        instances: [{ browser: "chromium" }]
      },
      coverage: componentCoverage
    }
  },
  mutation: {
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
  }
})
