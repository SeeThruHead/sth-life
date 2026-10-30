import { packageSuite } from "@sth-life/testing/Suites.ts"

export default packageSuite({
  name: "ynab",
  include: ["src/**/*.test.ts", "lint/**/*.test.ts"],
  uncovered: ["src/app/server.ts"],
  sequential: true
})
