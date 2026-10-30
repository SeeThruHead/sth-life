import react from "@vitejs/plugin-react"
import { isPureDomainModule } from "@sth-life/lint/layout.ts"
import { domainLayout, logicSuite, pureSuite, select, serverSuite } from "@sth-life/testing/Suites.ts"

const layout = domainLayout(isPureDomainModule)

export default select({
  pure: pureSuite(layout),
  logic: logicSuite(["src/client/app/**/update.ts", "tools/attribution.ts"]),
  server: serverSuite(layout, { passWithNoTests: true }),
  components: {
    plugins: [react()],
    test: {
      name: "components",
      environment: "jsdom",
      globals: true,
      setupFiles: ["./vitest.setup.ts"],
      include: ["src/client/components/**/*.test.tsx", "src/client/components/**/*.test.ts"]
    }
  }
})
