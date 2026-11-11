import { packageSuite } from "@sth-life/testing/Suites.ts"

export default packageSuite({
  name: "framework",
  uncovered: ["src/client/**", "src/**/*.testing.ts"],
  sequential: true
})
